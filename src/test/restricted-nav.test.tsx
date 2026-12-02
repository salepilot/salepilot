import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { DesktopSidebar } from '@/app/layouts/DesktopSidebar';
import { EntitlementsProvider, SubscriptionProvider, type SubscriptionStatus } from '@/shared/entitlements';

const DAY_MS = 86_400_000;

const user = { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner' as const, tenantId: 'ten_1' };

/**
 * El estado llega por el servidor simulado y los proveedores son los reales: simular el barril de
 * `entitlements` no alcanza a `TrialStatus` (el barril importa la UI y el ciclo de importación le
 * entrega el módulo sin simular), así que la prueba pasa por el mismo camino que la aplicación.
 */
const renderSidebar = (status: SubscriptionStatus, periodDaysRemaining: number) => {
  server.use(
    http.get('/api/v1/billing/subscription', () =>
      HttpResponse.json({
        ...db.billingSubscription,
        status,
        trialEndsAt: status === 'trial_expired' ? new Date(Date.now() - DAY_MS).toISOString() : null,
        currentPeriodEnd: new Date(Date.now() + periodDaysRemaining * DAY_MS - 60_000).toISOString(),
        serverTime: new Date().toISOString(),
      }),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/subscription']}>
        <EntitlementsProvider user={user} isAuthenticated subscription={{ plan: null, isTrialActive: false, hasFeature: () => true }}>
          <SubscriptionProvider>
            <DesktopSidebar isOpen onToggle={() => undefined} pathname="/subscription" isRoleAllowed={() => true} />
          </SubscriptionProvider>
        </EntitlementsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const navLinks = () =>
  Array.from(screen.getByRole('navigation', { name: 'Navegación principal de escritorio' }).querySelectorAll('a')).map(
    (link) => link.textContent?.trim(),
  );

describe('Menú con suscripción cancelada o prueba terminada', () => {
  it('shows the full menu while the subscription is active', async () => {
    renderSidebar('active', 20);
    expect(await screen.findByText('Activo')).toBeInTheDocument();
    expect(navLinks().length).toBeGreaterThan(1);
  });

  it.each<SubscriptionStatus>(['canceled', 'trial_expired'])(
    'keeps only Plan and Pedidos when the status is %s with no time left',
    async (status) => {
      renderSidebar(status, 0);
      // Con el plan vencido quedan Plan (restablecerlo) y Pedidos (cancelar y reembolsar: retracto, Ley 1480).
      await waitFor(() => expect(navLinks().map((label) => label.replace(/\d+$/, '')).sort()).toEqual(['Pedidos', 'Plan']));
    },
  );

  it('keeps the full menu and shows it as active while a canceled subscription has time left', async () => {
    renderSidebar('canceled', 5);
    expect(await screen.findByText('Activo')).toBeVisible();
    expect(navLinks().length).toBeGreaterThan(1);
  });

  it('shows the remaining service time when the subscription was canceled', async () => {
    renderSidebar('canceled', 5);
    expect(await screen.findByText('Cancelada, no se renovará. Quedan 5 días de servicio.')).toBeVisible();
  });

  it('shows the last day message when one day of service is left', async () => {
    renderSidebar('canceled', 1);
    expect(await screen.findByText('Cancelada, no se renovará. Hoy es el último día de servicio.')).toBeVisible();
  });
});
