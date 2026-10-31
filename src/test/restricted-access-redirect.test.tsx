// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { panelRoutes } from '@/app/App';
import { queryClient } from '@/shared/api';
import { setMockAuthUser } from '@/mocks/authHandlers';
import { resetDevState, updateDevState } from '@/mocks/devState';

const renderPanelAt = (path: string) => {
  // AppProviders restaura la sesión con /auth/refresh: el mock solo la concede a quien ya inició sesión.
  setMockAuthUser({
    id: 'usr_12345',
    email: 'carlos@ejemplo.co',
    fullName: 'Carlos Mendoza',
    role: 'owner',
    tenantId: 'tenant_1',
    companyName: 'Modas Medellín',
  });
  const router = createMemoryRouter(panelRoutes, { initialEntries: [path] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
};

// Bajo la carga de la suite completa el panel tarda más en montar; aislado pasa en menos de 20 s.
describe('Acceso restringido: la persona llega a Plan', { timeout: 120_000 }, () => {
  beforeEach(() => {
    // El cliente de consultas es compartido entre pruebas: sin esto la suscripción de un caso se reutiliza en el siguiente.
    queryClient.clear();
  });

  afterEach(() => {
    cleanup();
    resetDevState();
  });

  it.each(['trial_expired', 'canceled'] as const)(
    'redirects to the plan page when the status is %s and no service time is left',
    async (status) => {
      // Periodo pagado vencido ayer: no queda tiempo de servicio.
      updateDevState({ subscriptionStatus: status, canceledDaysLeft: -1, serverTimeOffsetMs: 0 });

      const router = renderPanelAt('/dashboard');

      await waitFor(() => expect(router.state.location.pathname).toBe('/billing'), { timeout: 45_000 });
      expect(
        await screen.findByRole('heading', { level: 1, name: /planes y consumo/i }, { timeout: 45_000 }),
      ).toBeInTheDocument();
    },
  );

  it('keeps the home page while a canceled subscription still has service time', async () => {
    updateDevState({ subscriptionStatus: 'canceled', canceledDaysLeft: 5 });

    const router = renderPanelAt('/dashboard');

    const nav = await screen.findByRole(
      'navigation',
      { name: /navegación principal de escritorio/i },
      { timeout: 45_000 },
    );
    expect(router.state.location.pathname).toBe('/dashboard');
    expect(nav.querySelectorAll('a').length).toBeGreaterThan(1);
  });

  it('keeps the plan page itself without redirect loops', async () => {
    updateDevState({ subscriptionStatus: 'trial_expired' });

    const router = renderPanelAt('/billing');

    expect(
      await screen.findByRole('heading', { level: 1, name: /planes y consumo/i }, { timeout: 45_000 }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/billing');
  });
});
