import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from './test-utils';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DesktopSidebar } from '@/app/layouts/DesktopSidebar';

const trial = vi.hoisted(() => ({
  state: { status: 'active' as string, periodDaysRemaining: 0 },
}));

vi.mock('@/shared/entitlements', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/entitlements')>();
  return {
    ...original,
    useTrial: () => ({
      status: trial.state.status,
      isTrialActive: false,
      daysRemaining: 0,
      periodDaysRemaining: trial.state.periodDaysRemaining,
      accessLevel: 'full',
      trialEndsAt: null,
      cancelAtPeriodEnd: false,
      dataRetentionEndsAt: null,
    }),
    useCan: () => ({ allowed: true }),
    // `useVisibleNavItems` consume este hook público; se deriva del mismo estado simulado.
    useSubscriptionRestriction: () =>
      trial.state.status === 'trial_expired' ||
      (trial.state.status === 'canceled' && trial.state.periodDaysRemaining <= 0),
  };
});

const renderSidebar = () =>
  render(
    <QueryClientProvider client={createTestQueryClient()}><MemoryRouter initialEntries={['/subscription']}>
      <DesktopSidebar isOpen onToggle={vi.fn()} pathname="/subscription" isRoleAllowed={() => true} />
    </MemoryRouter></QueryClientProvider>,
  );

const navLinks = () =>
  Array.from(screen.getByRole('navigation', { name: 'Navegación principal de escritorio' }).querySelectorAll('a')).map(
    (link) => link.textContent?.trim(),
  );

describe('Menú con suscripción cancelada o prueba terminada', () => {
  beforeEach(() => {
    trial.state = { status: 'active', periodDaysRemaining: 0 };
  });

  it('shows the full menu while the subscription is active', () => {
    renderSidebar();
    expect(navLinks().length).toBeGreaterThan(1);
  });

  it.each(['canceled', 'trial_expired'])('keeps only the Plan option when the status is %s with no time left', (status) => {
    trial.state = { status, periodDaysRemaining: 0 };
    renderSidebar();
    expect(navLinks()).toEqual(['Plan']);
  });

  it('keeps the full menu and shows it as active while a canceled subscription has time left', () => {
    trial.state = { status: 'canceled', periodDaysRemaining: 5 };
    renderSidebar();
    expect(navLinks().length).toBeGreaterThan(1);
    expect(screen.getByText('Activo')).toBeVisible();
  });

  it('shows the remaining service time when the subscription was canceled', () => {
    trial.state = { status: 'canceled', periodDaysRemaining: 5 };
    renderSidebar();
    expect(screen.getByText('Cancelada, no se renovará. Quedan 5 días de servicio.')).toBeVisible();
  });

  it('shows the last day message when one day of service is left', () => {
    trial.state = { status: 'canceled', periodDaysRemaining: 1 };
    renderSidebar();
    expect(screen.getByText('Cancelada, no se renovará. Hoy es el último día de servicio.')).toBeVisible();
  });
});
