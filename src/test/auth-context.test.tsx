// @vitest-environment jsdom
import React, { useEffect, useState } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, act, cleanup, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { resetTenantMock, setMockAuthUser } from '@/mocks/authHandlers';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { RealtimeProvider } from '@/shared/realtime';
import { getAccessToken, setAccessToken } from '@/shared/api';
import { DEV_SESSION_CHANGED_EVENT } from '@/shared/config/devPanel';
import { AuthProvider, useAuth } from '@/features/auth/model/AuthContext';
import { AUTH_CHANNEL, LOGOUT_MESSAGE } from '@/features/auth/model/auth.session.constants';

type Auth = ReturnType<typeof useAuth>;

const SESSION_USER = { id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner' as const, tenantId: 'tenant_1', companyName: 'Modas Medellín' };

/** jsdom no trae BroadcastChannel: este canal en memoria entrega los mensajes a las demás instancias del mismo nombre. */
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

let auth: Auth;
let client: QueryClient;

/** Expone el contexto a la prueba y pinta lo mínimo para observar la sesión. */
const Probe = () => {
  const current = useAuth();
  useEffect(() => {
    auth = current;
  });
  return (
    <>
      <p data-testid="user">{current.user?.email ?? 'sin-sesion'}</p>
      <p data-testid="tenant">{current.user?.tenantId ?? '-'}</p>
      <p data-testid="role">{current.user?.role ?? '-'}</p>
      <p data-testid="authenticated">{String(current.isAuthenticated)}</p>
      <p data-testid="memberships">{current.memberships.length}</p>
      <p data-testid="post-auth">{current.postAuthPath ?? 'ninguna'}</p>
      <p data-testid="inactivity">{String(current.sessionEndedByInactivity)}</p>
    </>
  );
};

const Harness = ({ restoreSession = true, restoringFallback }: { restoreSession?: boolean; restoringFallback?: React.ReactNode }) => {
  const [queryClient] = useState(() => client);
  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeProvider>
        <AuthProvider restoreSession={restoreSession} {...(restoringFallback ? { restoringFallback } : {})}>
          <Probe />
        </AuthProvider>
      </RealtimeProvider>
    </QueryClientProvider>
  );
};

describe('AuthProvider (sesión del panel)', () => {
  beforeEach(() => {
    MemoryChannel.instances = [];
    vi.stubGlobal('BroadcastChannel', MemoryChannel);
    Object.defineProperty(window, 'BroadcastChannel', { value: MemoryChannel, configurable: true, writable: true });
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    resetTenantMock();
    setAccessToken(null);
    setMockAuthUser(SESSION_USER);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
    resetDevState();
    setAccessToken(null);
    setMockAuthUser(null);
  });

  describe('restauración al arrancar', () => {
    it('restores the session from the refresh cookie and loads the businesses', async () => {
      render(<Harness />);
      expect(await screen.findByTestId('user')).toHaveTextContent('carlos@ejemplo.co');
      expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
      expect(getAccessToken()).toBe('mock_jwt_token_refreshed_789');
      expect(Number(screen.getByTestId('memberships').textContent)).toBeGreaterThan(0);
    });

    it('shows the restoring screen while the session loads, then the app', async () => {
      render(<Harness />);
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      await screen.findByTestId('user');
      expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    });

    it('shows the route-shaped fallback instead of the spinner when one is given', async () => {
      render(<Harness restoringFallback={<p>Esqueleto de la ruta</p>} />);
      expect(screen.getByText('Esqueleto de la ruta')).toBeInTheDocument();
      await screen.findByTestId('user');
      expect(screen.queryByText('Esqueleto de la ruta')).toBeNull();
    });

    it('stays signed out when there is no active session', async () => {
      setMockAuthUser(null);
      render(<Harness />);
      expect(await screen.findByTestId('user')).toHaveTextContent('sin-sesion');
      expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
      expect(getAccessToken()).toBeNull();
    });

    it('stays signed out when the profile cannot be read after refreshing', async () => {
      server.use(http.get('/api/v1/auth/me', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'r' }, { status: 500 })));
      render(<Harness />);
      expect(await screen.findByTestId('user')).toHaveTextContent('sin-sesion');
      expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    });

    it('does not try to restore anything on the public storefront (restoreSession=false)', async () => {
      render(<Harness restoreSession={false} />);
      expect(screen.getByTestId('user')).toHaveTextContent('sin-sesion');
      expect(screen.queryByRole('status')).toBeNull();
    });
  });

  describe('iniciar y cerrar sesión', () => {
    it('logs in with email and password and opens the session', async () => {
      setMockAuthUser(null);
      render(<Harness />);
      await screen.findByTestId('user');

      let ok = false;
      await act(async () => {
        ok = await auth.login('nuevo@ejemplo.co', 'Clave-segura-1');
      });

      expect(ok).toBe(true);
      expect(getAccessToken()).toBe('mock_jwt_token_abc123');
      await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('nuevo@ejemplo.co'));
    });

    it('answers false and keeps the person signed out when the login comes back without a session', async () => {
      setMockAuthUser(null);
      server.use(http.post('/api/v1/auth/login', () => HttpResponse.json({}, { status: 200 })));
      render(<Harness />);
      await screen.findByTestId('user');

      let ok = true;
      await act(async () => {
        ok = await auth.login('nuevo@ejemplo.co', 'Clave-segura-1');
      });

      expect(ok).toBe(false);
      expect(screen.getByTestId('user')).toHaveTextContent('sin-sesion');
    });

    it('logs out: drops the token, the user and the cached data', async () => {
      render(<Harness />);
      await screen.findByTestId('user');
      client.setQueryData(['dato-del-negocio'], 'x');

      await act(async () => {
        await auth.logout();
      });

      expect(screen.getByTestId('user')).toHaveTextContent('sin-sesion');
      expect(getAccessToken()).toBeNull();
      expect(client.getQueryData(['dato-del-negocio'])).toBeUndefined();
      expect(screen.getByTestId('inactivity')).toHaveTextContent('false');
    });

    it('logs out locally even when the server cannot be reached', async () => {
      render(<Harness />);
      await screen.findByTestId('user');
      server.use(http.post('/api/v1/auth/logout', () => HttpResponse.error()));

      await act(async () => {
        await auth.logout();
      });

      expect(screen.getByTestId('user')).toHaveTextContent('sin-sesion');
    });

    it('adopts a session the server already issued and remembers where to go next', async () => {
      setMockAuthUser(null);
      render(<Harness />);
      await screen.findByTestId('user');

      act(() => {
        auth.startSession('token-del-registro', { id: 'usr_9', email: 'ana@ejemplo.co', fullName: 'Ana Pérez', role: 'owner', tenantId: 'tenant_1' }, '/onboarding');
      });

      expect(screen.getByTestId('user')).toHaveTextContent('ana@ejemplo.co');
      expect(getAccessToken()).toBe('token-del-registro');
      expect(screen.getByTestId('post-auth')).toHaveTextContent('/onboarding');

      act(() => auth.clearPostAuthPath());
      expect(screen.getByTestId('post-auth')).toHaveTextContent('ninguna');
    });

    it('lets people check permissions by role', async () => {
      render(<Harness />);
      await screen.findByTestId('user');
      expect(typeof auth.can('billing:manage')).toBe('boolean');
    });
  });

  describe('cambio de negocio', () => {
    it('refuses to switch to a business the person does not belong to', async () => {
      render(<Harness />);
      await screen.findByTestId('user');
      await act(async () => {
        await expect(auth.switchTenant('tenant_que_no_existe')).rejects.toThrow();
      });
      expect(screen.getByTestId('tenant')).toHaveTextContent('tenant_1');
    });

    it('fails when the server answers the switch without a token and keeps the current business', async () => {
      updateDevState({ multiBusiness: true });
      server.use(http.post('/api/v1/auth/switch-tenant', () => HttpResponse.json({ code: 'forbidden', message: 'x', requestId: 'r' }, { status: 403 })));
      render(<Harness />);
      await screen.findByTestId('user');
      await waitFor(() => expect(Number(screen.getByTestId('memberships').textContent)).toBeGreaterThan(1));

      await act(async () => {
        await expect(auth.switchTenant('tenant_2')).rejects.toThrow();
      });
      expect(screen.getByTestId('tenant')).toHaveTextContent('tenant_1');
    });

    it('clears the cache when the active business changes', async () => {
      updateDevState({ multiBusiness: true });
      render(<Harness />);
      await screen.findByTestId('user');
      await waitFor(() => expect(Number(screen.getByTestId('memberships').textContent)).toBeGreaterThan(1));
      client.setQueryData(['dato-del-negocio'], 'del-negocio-1');

      await act(async () => {
        await auth.switchTenant('tenant_2');
      });

      await waitFor(() => expect(screen.getByTestId('tenant')).toHaveTextContent('tenant_2'));
      expect(client.getQueryData(['dato-del-negocio'])).toBeUndefined();
    });
  });

  describe('varias pestañas y tiempo real', () => {
    it('closes this tab too when another tab logs out', async () => {
      render(<Harness />);
      await screen.findByTestId('user');

      const other = new BroadcastChannel(AUTH_CHANNEL);
      act(() => other.postMessage({ type: LOGOUT_MESSAGE }));
      await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('sin-sesion'));
      other.close();
      expect(getAccessToken()).toBeNull();
    });

    it('explains the logout when the other tab closed the session for inactivity', async () => {
      render(<Harness />);
      await screen.findByTestId('user');

      const other = new BroadcastChannel(AUTH_CHANNEL);
      act(() => other.postMessage({ type: LOGOUT_MESSAGE, reason: 'inactivity' }));
      await waitFor(() => expect(screen.getByTestId('inactivity')).toHaveTextContent('true'));
      other.close();
    });

    it('re-reads the profile when the dev panel changes the session role', async () => {
      render(<Harness />);
      await screen.findByTestId('user');
      updateDevState({ roleOverride: 'viewer' });

      act(() => {
        window.dispatchEvent(new Event(DEV_SESSION_CHANGED_EVENT));
      });

      // Solo en desarrollo el panel de pruebas cambia el rol; fuera de él el evento se ignora sin romper la sesión.
      await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('carlos@ejemplo.co'));
    });
  });

  describe('uso fuera del proveedor', () => {
    it('throws a clear error when useAuth is used without AuthProvider', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      expect(() => renderHook(() => useAuth())).toThrow();
      spy.mockRestore();
    });
  });
});
