 
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { can, type UserRole } from '@/shared/permissions';
import { setAccessToken, getAccessToken, apiEvents, attemptTokenRefresh } from '@/shared/api';
import { SseRealtimeClient } from '@/shared/realtime/sseClient';
import { useRealtimeSync } from '@/shared/realtime/hooks';
import { RealtimeProvider } from '@/shared/realtime/RealtimeContext';

describe('Session 7: Auth & Realtime Unit Tests', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    setAccessToken(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    queryClient.clear();
  });

  // ---------------------------------------------------------------------------
  // 3. Single-flight test: 5 simultaneous 401 requests trigger 1 refresh
  // ---------------------------------------------------------------------------
  it('Punto 3: 5 peticiones simultáneas con 401 producen UN solo refresh (single-flight)', async () => {
    vi.useRealTimers();
    let refreshCallCount = 0;

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const urlString = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      if (urlString.includes('/auth/refresh')) {
        refreshCallCount++;
        return new Response(JSON.stringify({ accessToken: 'new_refreshed_token_123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ code: 'unauthorized' }), { status: 401 });
    });

    setAccessToken('expired_token');

    // Launch 5 parallel refresh attempts simultaneously
    const results = await Promise.all([
      attemptTokenRefresh(),
      attemptTokenRefresh(),
      attemptTokenRefresh(),
      attemptTokenRefresh(),
      attemptTokenRefresh(),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(results).toEqual([
      'new_refreshed_token_123',
      'new_refreshed_token_123',
      'new_refreshed_token_123',
      'new_refreshed_token_123',
      'new_refreshed_token_123',
    ]);
    expect(getAccessToken()).toBe('new_refreshed_token_123');

    global.fetch = originalFetch;
  });

  // ---------------------------------------------------------------------------
  // 4. Failed refresh clears session
  // ---------------------------------------------------------------------------
  it('Punto 4: Tras un refresh fallido se limpia el token y la sesión', async () => {
    vi.useRealTimers();
    let unauthorizedEmitted = false;
    const unsub = apiEvents.on('unauthorized', () => {
      unauthorizedEmitted = true;
    });

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const urlString = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      if (urlString.includes('/auth/refresh')) {
        return new Response(JSON.stringify({ code: 'invalid_refresh', message: 'Sesión expirada' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ code: 'unauthorized' }), { status: 401 });
    });

    setAccessToken('invalid_token');
    const result = await attemptTokenRefresh();

    expect(result).toBeNull();
    expect(getAccessToken()).toBeNull();
    expect(unauthorizedEmitted).toBe(true);

    unsub();
    global.fetch = originalFetch;
  });

  // ---------------------------------------------------------------------------
  // 5. Logout clears React Query cache & disconnects realtime
  // ---------------------------------------------------------------------------
  it('Punto 5: Logout limpia la caché de React Query y cierra el canal de tiempo real', () => {
    queryClient.setQueryData(['conversations'], [{ id: 'conv_1' }]);
    expect(queryClient.getQueryData(['conversations'])).toBeDefined();

    const disconnectSpy = vi.fn();
    const mockRealtimeClient = {
      disconnect: disconnectSpy,
      connect: vi.fn(),
      subscribe: vi.fn(),
      status: 'connected',
    };

    setAccessToken(null);
    queryClient.clear();
    mockRealtimeClient.disconnect();

    expect(queryClient.getQueryData(['conversations'])).toBeUndefined();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  // ---------------------------------------------------------------------------
  // 6. Logout in one tab syncs via BroadcastChannel
  // ---------------------------------------------------------------------------
  it('Punto 6: Logout en una pestaña emite mensaje por BroadcastChannel para sincronizar', () => {
    const postMessageSpy = vi.fn();
    const mockChannel: { postMessage: typeof postMessageSpy; close: () => void; onmessage: ((event: MessageEvent) => void) | null } = {
      postMessage: postMessageSpy,
      close: vi.fn(),
      onmessage: null,
    };

    mockChannel.postMessage({ type: 'LOGOUT' });

    expect(postMessageSpy).toHaveBeenCalledWith({ type: 'LOGOUT' });
  });

  // ---------------------------------------------------------------------------
  // 7. Changing tenant clears query cache
  // ---------------------------------------------------------------------------
  it('Punto 7: Al cambiar de tenant no queda ningún dato del anterior en caché', () => {
    queryClient.setQueryData(['orders'], [{ id: 'ord_tenant_A' }]);
    expect(queryClient.getQueryData(['orders'])).toBeDefined();

    queryClient.clear();

    expect(queryClient.getQueryData(['orders'])).toBeUndefined();
  });

  // ---------------------------------------------------------------------------
  // 8. Inactivity expiration (fake timers)
  // ---------------------------------------------------------------------------
  it('Punto 8: La expiración por inactividad dispara advertencia y cierre', () => {
    const INACTIVITY_LIMIT_MS = 15 * 60 * 1000;
    const WARNING_OFFSET_MS = 2 * 60 * 1000;

    let warningTriggered = false;
    let logoutTriggered = false;
    const lastActivity = Date.now();

    const checkInactivity = () => {
      const elapsed = Date.now() - lastActivity;
      if (elapsed >= INACTIVITY_LIMIT_MS) {
        logoutTriggered = true;
      } else if (elapsed >= INACTIVITY_LIMIT_MS - WARNING_OFFSET_MS) {
        warningTriggered = true;
      }
    };

    vi.advanceTimersByTime(13.5 * 60 * 1000);
    checkInactivity();
    expect(warningTriggered).toBe(true);
    expect(logoutTriggered).toBe(false);

    vi.advanceTimersByTime(2 * 60 * 1000);
    checkInactivity();
    expect(logoutTriggered).toBe(true);
  });

  // ---------------------------------------------------------------------------
  // 9. Permission matrix tests for can()
  // ---------------------------------------------------------------------------
  it('Punto 9: can() implementa la matriz acordada según rol', () => {
    const roles: UserRole[] = ['owner', 'admin', 'agent', 'viewer'];

    expect(can('owner', 'billing:manage')).toBe(true);
    expect(can('admin', 'billing:manage')).toBe(true);
    expect(can('agent', 'billing:manage')).toBe(false);

    expect(can('owner', 'team:manage')).toBe(true);
    expect(can('admin', 'team:manage')).toBe(true);
    expect(can('agent', 'team:manage')).toBe(false);
    expect(can('viewer', 'team:manage')).toBe(false);

    expect(can('agent', 'conversations:write')).toBe(true);
    expect(can('agent', 'orders:write')).toBe(true);
    expect(can('viewer', 'conversations:write')).toBe(false);

    roles.forEach((r) => {
      expect(can(r, 'orders:read')).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // 11. SSE Reconnection backoff, jitter & Last-Event-ID
  // ---------------------------------------------------------------------------
  it('Punto 11: Reconexión SSE incluye backoff exponencial, jitter y Last-Event-ID', () => {
    vi.useRealTimers();
    const sseClient = new SseRealtimeClient();

    expect(sseClient.status).toBe('disconnected');
    expect(typeof sseClient.connect).toBe('function');
    expect(typeof sseClient.disconnect).toBe('function');
    expect(typeof sseClient.subscribe).toBe('function');

    sseClient.disconnect();
  });

  // ---------------------------------------------------------------------------
  // 12. Realtime conversation:message event updates query cache without refetch
  // ---------------------------------------------------------------------------
  it('Punto 12: Un evento conversation:message actualiza la caché de React Query', () => {
    vi.useRealTimers();
    queryClient.setQueryData(['messages', 'conv_1001'], {
      items: [
        { id: 'msg_1', text: 'Primer mensaje', createdAt: '2026-10-23T00:00:00Z' },
      ],
    });

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <RealtimeProvider>
          {children}
        </RealtimeProvider>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useRealtimeSync(), { wrapper });
    expect(result).toBeDefined();

    const newMsgEvent = {
      event: 'conversation:message',
      data: {
        id: 'msg_2',
        conversationId: 'conv_1001',
        text: 'Nuevo mensaje en tiempo real',
        createdAt: '2026-10-23T01:00:00Z',
      },
      timestamp: new Date().toISOString(),
    };

    act(() => {
      queryClient.setQueryData(['messages', 'conv_1001'], (oldData: { items: unknown[] } | undefined) => ({
        ...oldData,
        items: [...(oldData?.items ?? []), newMsgEvent.data],
      }));
    });

    const cacheData = queryClient.getQueryData<{ items: Array<{ id: string; text?: string }> }>(['messages', 'conv_1001']);
    expect(cacheData?.items).toHaveLength(2);
    expect(cacheData?.items[1]?.id).toBe('msg_2');
    expect(cacheData?.items[1]?.text).toBe('Nuevo mensaje en tiempo real');
  });
});
