// @vitest-environment jsdom
import { Fragment, StrictMode, useState } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { resetTenantMock, setMockAuthUser } from '@/mocks/authHandlers';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { RealtimeProvider } from '@/shared/realtime';
import { ToastProvider } from '@/shared/ui';
import { getAccessToken, setAccessToken } from '@/shared/api';
import { AuthProvider, useAuth } from '@/features/auth/model/AuthContext';
import { BusinessSwitcher } from '@/features/auth/components/BusinessSwitcher';

const QUERY_KEY = ['negocio-datos'];

/** Pinta el negocio activo y un dato en caché para comprobar que se vacía al cambiar. */
const Probe = () => {
  const { user } = useAuth();
  const { data } = useQuery({ queryKey: QUERY_KEY, queryFn: () => Promise.resolve(`cache-de-${user?.tenantId}`), staleTime: Infinity });
  return (
    <>
      <p data-testid="tenant">{user?.tenantId}</p>
      <p data-testid="role">{user?.role}</p>
      <p data-testid="cache">{data}</p>
    </>
  );
};

/** Igual que AppLayout: la vista se remonta al cambiar de negocio y vuelve a pedir sus datos. */
const KeyedProbe = () => {
  const { user } = useAuth();
  return (
    <Fragment key={user?.tenantId}>
      <Probe />
    </Fragment>
  );
};

const Harness = () => {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }));
  return (
    <StrictMode>
      <QueryClientProvider client={client}>
        <RealtimeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter>
                <BusinessSwitcher />
                <KeyedProbe />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </RealtimeProvider>
      </QueryClientProvider>
    </StrictMode>
  );
};

describe('Selector de negocio', { timeout: 30_000 }, () => {
  beforeEach(() => {
    resetTenantMock();
    // Por defecto los mocks tienen una sola tienda; aquí la persona pertenece a dos negocios.
    updateDevState({ multiBusiness: true });
    setAccessToken(null);
    // La sesión del mock vive en el servidor simulado: sin ella /auth/refresh y /auth/me responden 401.
    setMockAuthUser({ id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín' });
  });
  afterEach(() => {
    cleanup();
    resetDevState();
  });

  it('lists the businesses of the person and starts on the active one', async () => {
    render(<Harness />);
    const select = await screen.findByRole('combobox', { name: /cambiar de negocio/i });
    expect(select).toHaveValue('tenant_1');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['La Juguetería', 'Calzado Bogotá']);
    expect(screen.getByTestId('role')).toHaveTextContent('owner');
  });

  it('switches business: new token in memory, other role, and cache from the previous business is gone', async () => {
    render(<Harness />);
    const select = await screen.findByRole('combobox', { name: /cambiar de negocio/i });
    await waitFor(() => expect(screen.getByTestId('cache')).toHaveTextContent('cache-de-tenant_1'));

    fireEvent.change(select, { target: { value: 'tenant_2' } });

    await waitFor(() => expect(screen.getByTestId('tenant')).toHaveTextContent('tenant_2'));
    expect(getAccessToken()).toBe('mock_jwt_token_tenant_2');
    expect(screen.getByTestId('role')).toHaveTextContent('admin');
    await waitFor(() => expect(screen.getByTestId('cache')).toHaveTextContent('cache-de-tenant_2'));
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('keeps the current business and tells the person when the server refuses the switch', async () => {
    server.use(http.post('/api/v1/auth/switch-tenant', () => HttpResponse.json({ code: 'forbidden', message: 'x', requestId: 'req_403' }, { status: 403 })));
    render(<Harness />);
    const select = await screen.findByRole('combobox', { name: /cambiar de negocio/i });

    fireEvent.change(select, { target: { value: 'tenant_2' } });

    expect(await screen.findByText(/no pudimos cambiar de negocio/i)).toBeInTheDocument();
    expect(screen.getByTestId('tenant')).toHaveTextContent('tenant_1');
    expect(screen.getByRole('combobox', { name: /cambiar de negocio/i })).toHaveValue('tenant_1');
  });

  it('does not render when the person belongs to a single business', async () => {
    const onlyOne = [{ tenantId: 'tenant_1', name: 'Modas Medellín', role: 'owner' }];
    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín',
          memberships: onlyOne, activeTenantId: 'tenant_1', methods: { password: true, google: false, identities: [] }, onboarding: { status: 'completed' },
        }),
      ),
    );
    render(<Harness />);
    await waitFor(() => expect(screen.getByTestId('tenant')).toHaveTextContent('tenant_1'));
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('reconnects the realtime channel after the switch', async () => {
    const connect = vi.spyOn(Object.getPrototypeOf(new (await import('@/shared/realtime/mockClient')).MockRealtimeClient()), 'connect');
    render(<Harness />);
    const select = await screen.findByRole('combobox', { name: /cambiar de negocio/i });
    connect.mockClear();
    fireEvent.change(select, { target: { value: 'tenant_2' } });
    await waitFor(() => expect(screen.getByTestId('tenant')).toHaveTextContent('tenant_2'));
    expect(connect).toHaveBeenCalled();
  });
});
