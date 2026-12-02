// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { setMockAuthUser } from '@/mocks/authHandlers';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { apiClient, apiEvents, attemptTokenRefresh, getAccessToken, setAccessToken } from '@/shared/api';
import { RealtimeProvider } from '@/shared/realtime';
import { createSseParser, type SseFrame } from '@/shared/realtime/sseParser';
import { SseRealtimeClient } from '@/shared/realtime/sseClient';
import { AuthProvider, useAuth } from '@/features/auth/model/AuthContext';
import { AUTH_CHANNEL, SESSION_MESSAGE } from '@/features/auth/model/auth.session.constants';

const unauthorized = () => HttpResponse.json({ code: 'unauthenticated', message: 'x', requestId: 'r' }, { status: 401 });
const refreshOk = (token: string) => http.post('/api/v1/auth/refresh', () => HttpResponse.json({ accessToken: token }));

afterEach(() => {
  vi.restoreAllMocks();
  setAccessToken(null);
});

describe('Reintento tras un 401', () => {
  const body = { fullName: 'Ana Pérez', phone: '+573001234567' };

  it('repite la petición con el mismo cuerpo y el token renovado', async () => {
    const seen: Array<{ authorization: string | null; body: unknown }> = [];
    server.use(
      refreshOk('token-nuevo'),
      http.post('/api/v1/contacts', async ({ request }) => {
        seen.push({ authorization: request.headers.get('authorization'), body: await request.json() });
        return seen.length === 1 ? unauthorized() : HttpResponse.json({ id: 'con_1' }, { status: 201 });
      }),
    );
    setAccessToken('token-vencido');

    const { response } = await apiClient.POST('/contacts', { body });

    expect(response.status).toBe(201);
    expect(seen).toEqual([
      { authorization: 'Bearer token-vencido', body },
      { authorization: 'Bearer token-nuevo', body },
    ]);
  });

  it('entrega el error real del reintento, no el 401 original', async () => {
    let calls = 0;
    server.use(
      refreshOk('token-nuevo'),
      http.post('/api/v1/contacts', () => {
        calls += 1;
        return calls === 1 ? unauthorized() : HttpResponse.json({ code: 'contact_exists', message: 'x', requestId: 'req_409' }, { status: 409 });
      }),
    );
    setAccessToken('token-vencido');

    await expect(apiClient.POST('/contacts', { body })).rejects.toMatchObject({ status: 409, code: 'contact_exists', requestId: 'req_409' });
  });
});

describe('Renovación de la sesión', () => {
  it('un fallo del servidor al renovar conserva la sesión', async () => {
    const expired = vi.fn();
    const stop = apiEvents.on('session_expired', expired);
    server.use(http.post('/api/v1/auth/refresh', () => HttpResponse.json({}, { status: 503 })));
    setAccessToken('token-vigente');

    await expect(attemptTokenRefresh()).resolves.toBeNull();

    expect(getAccessToken()).toBe('token-vigente');
    expect(expired).not.toHaveBeenCalled();
    stop();
  });

  it('el rechazo del servidor cierra la sesión', async () => {
    const expired = vi.fn();
    const stop = apiEvents.on('session_expired', expired);
    server.use(http.post('/api/v1/auth/refresh', unauthorized));
    setAccessToken('token-vencido');

    await expect(attemptTokenRefresh()).resolves.toBeNull();

    expect(getAccessToken()).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
    stop();
  });

  it('una renovación que llega después de cerrar sesión no la revive', async () => {
    server.use(refreshOk('token-tardio'));
    setAccessToken('token-vigente');

    const pending = attemptTokenRefresh();
    setAccessToken(null);

    await expect(pending).resolves.toBeNull();
    expect(getAccessToken()).toBeNull();
  });
});

describe('Sesión del panel', () => {
  class MemoryChannel {
    static instances: MemoryChannel[] = [];
    onmessage: ((event: { data: unknown }) => void) | null = null;
    constructor(readonly name: string) {
      MemoryChannel.instances.push(this);
    }
    postMessage(data: unknown) {
      MemoryChannel.instances.filter((channel) => channel !== this && channel.name === this.name).forEach((channel) => channel.onmessage?.({ data }));
    }
    close() {
      MemoryChannel.instances = MemoryChannel.instances.filter((channel) => channel !== this);
    }
  }

  const user = { id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner' as const, tenantId: 'tenant_1', companyName: 'Modas Medellín' };
  let client: QueryClient;

  const Probe = () => {
    const current = useAuth();
    return <p data-testid="user">{current.user ? `${current.user.email} ${current.user.tenantId}` : 'sin-sesion'}</p>;
  };

  const renderSession = () =>
    render(
      <QueryClientProvider client={client}>
        <RealtimeProvider>
          <AuthProvider>
            <Probe />
          </AuthProvider>
        </RealtimeProvider>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    MemoryChannel.instances = [];
    Object.defineProperty(window, 'BroadcastChannel', { value: MemoryChannel, configurable: true, writable: true });
    vi.stubGlobal('BroadcastChannel', MemoryChannel);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    setMockAuthUser(user);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    resetDevState();
    setMockAuthUser(null);
  });

  it('cuando la sesión expira se cierra y no queda nada del negocio en memoria', async () => {
    renderSession();
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('carlos@ejemplo.co'));
    client.setQueryData(['dato-del-negocio'], 'x');
    server.use(http.post('/api/v1/auth/refresh', unauthorized));

    await act(async () => {
      await attemptTokenRefresh();
    });

    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('sin-sesion'));
    expect(client.getQueryData(['dato-del-negocio'])).toBeUndefined();
  });

  it('si otra pestaña cambia de negocio, esta descarta sus datos y relee la sesión', async () => {
    updateDevState({ multiBusiness: true });
    renderSession();
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('tenant_1'));
    client.setQueryData(['dato-del-negocio'], 'del-negocio-1');
    // La otra pestaña cambia de negocio en el servidor y avisa.
    await apiClient.POST('/auth/switch-tenant', { body: { tenantId: 'tenant_2' } });

    const other = new BroadcastChannel(AUTH_CHANNEL);
    act(() => other.postMessage({ type: SESSION_MESSAGE, userId: user.id, tenantId: 'tenant_2' }));

    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('tenant_2'));
    expect(client.getQueryData(['dato-del-negocio'])).toBeUndefined();
    other.close();
  });
});

describe('Lector de text/event-stream', () => {
  it('une los eventos aunque lleguen en trozos y descarta los latidos', () => {
    const frames: SseFrame[] = [];
    const push = createSseParser((frame) => frames.push(frame));

    [': conectado\n\nid: 7\neve', 'nt: order.created\r', '\ndata: {"orderId":', '"ord_1"}\n\n', ': latido\n\n', 'data: a\ndata: b\n\n'].forEach(push);

    expect(frames).toEqual([
      { event: 'order.created', data: '{"orderId":"ord_1"}', id: '7' },
      { event: 'message', data: 'a\nb', id: '7' },
    ]);
  });
});

describe('Cliente en tiempo real', () => {
  it('se autentica con cabecera, entrega eventos con nombre y reanuda con Last-Event-ID', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const requests: Array<{ authorization: string | null; lastEventId: string | null; url: string }> = [];
    server.use(
      http.get('/api/v1/events', ({ request }) => {
        requests.push({ authorization: request.headers.get('authorization'), lastEventId: request.headers.get('last-event-id'), url: request.url });
        return new HttpResponse('id: 41\nevent: order.created\ndata: {"orderId":"ord_1"}\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
      }),
    );
    setAccessToken('token-vigente');
    const realtime = new SseRealtimeClient();
    const received = vi.fn();
    realtime.subscribe('order.created', received);

    realtime.connect();
    await waitFor(() => expect(requests).toHaveLength(2), { timeout: 8000 });
    realtime.disconnect();

    expect(received.mock.calls[0]?.[0]).toMatchObject({ event: 'order.created', data: { orderId: 'ord_1' }, lastEventId: '41' });
    expect(requests[0]).toMatchObject({ authorization: 'Bearer token-vigente', lastEventId: null });
    expect(requests[1]).toMatchObject({ lastEventId: '41' });
    expect(requests[0]?.url).not.toContain('token');
    expect(realtime.status).toBe('disconnected');
  });

  it('reabre sin pasar por «reconectando» cuando el servidor cierra un flujo sano (proxy con límite de duración)', async () => {
    const requests: Array<string | null> = [];
    server.use(
      http.get('/api/v1/events', ({ request }) => {
        requests.push(request.headers.get('last-event-id'));
        const encoder = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode('id: 7\nevent: order.created\ndata: {"orderId":"ord_7"}\n\n'));
            // Vive más que el mínimo de un flujo sano y se cierra limpio, como el servidor al llegar a su vida máxima.
            setTimeout(() => controller.close(), 2100);
          },
        });
        return new HttpResponse(body, { headers: { 'Content-Type': 'text/event-stream' } });
      }),
    );
    setAccessToken('token-vigente');
    const realtime = new SseRealtimeClient();
    const statuses: string[] = [];
    realtime.onStatusChange((status) => statuses.push(status));

    realtime.connect();
    await waitFor(() => expect(requests).toHaveLength(2), { timeout: 8000 });
    realtime.disconnect();

    expect(requests[1]).toBe('7');
    expect(statuses).not.toContain('reconnecting');
  });
});
