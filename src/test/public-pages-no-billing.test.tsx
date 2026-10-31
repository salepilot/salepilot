// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { setMockAuthUser } from '@/mocks/authHandlers';
import { setAccessToken } from '@/shared/api';
import { AppProviders } from '@/app/providers';

/** Cuenta las consultas de facturación que salen al montar los providers globales. */
const trackBilling = () => {
  const calls: string[] = [];
  server.use(
    http.get('/api/v1/billing/subscription', () => {
      calls.push('subscription');
      return HttpResponse.json({});
    }),
    http.get('/api/v1/billing/entitlements', () => {
      calls.push('entitlements');
      return HttpResponse.json({});
    }),
  );
  return calls;
};

const renderApp = (restoreSession: boolean) =>
  render(
    <AppProviders restoreSession={restoreSession}>
      <MemoryRouter>
        <p>contenido público</p>
      </MemoryRouter>
    </AppProviders>,
  );

describe('Páginas públicas sin sesión', () => {
  beforeEach(() => setAccessToken(null));

  it('no pide plan ni entitlements cuando no hay sesión', async () => {
    const calls = trackBilling();
    renderApp(false);

    expect(await screen.findByText('contenido público')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(calls).toEqual([]);
  });

  it('sí pide plan y entitlements cuando la sesión está activa', async () => {
    const calls = trackBilling();
    setMockAuthUser({
      id: 'usr_12345',
      email: 'carlos@ejemplo.co',
      fullName: 'Carlos Mendoza',
      role: 'owner',
      tenantId: 'tenant_1',
      companyName: 'Modas Medellín',
    });

    renderApp(true);

    expect(await screen.findByText('contenido público')).toBeInTheDocument();
    await waitFor(() => expect([...calls].sort()).toEqual(['entitlements', 'subscription']));
  });

  it('mientras restaura la sesión muestra la forma de la entrada pública, no el spinner del panel', async () => {
    // Retiene el refresh para poder observar el estado intermedio del provider.
    server.use(
      http.post('/api/v1/auth/refresh', async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return HttpResponse.json({}, { status: 401 });
      }),
    );

    render(
      <AppProviders restoreSession restoringFallback={<div data-testid="entry-skeleton" />}>
        <MemoryRouter>
          <p>contenido público</p>
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByTestId('entry-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('Iniciando sesión segura…')).not.toBeInTheDocument();
    expect(screen.queryByText('contenido público')).not.toBeInTheDocument();

    expect(await screen.findByText('contenido público')).toBeInTheDocument();
    expect(screen.queryByTestId('entry-skeleton')).not.toBeInTheDocument();
  });
});
