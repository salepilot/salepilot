import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthCardHeader, FormAlert, PasswordInput, ToastProvider } from '@/shared/ui';
import { CurrentPlanSummary } from '@/features/billing/components/CurrentPlanSummary';
import { ChangePlanButton } from '@/features/billing/components/ChangePlanButton';
import { planLosses } from '@/features/billing/api/planLosses';
import type { EntitlementsViewModel, PlanViewModel, SubscriptionViewModel } from '@/features/billing/api/mappers';
import { MemberList } from '@/features/team/components/MemberList';
import type { TeamMemberViewModel } from '@/features/team/api/mappers';
import { EmailCodeStep } from '@/features/auth/components/EmailCodeStep';
import { SubscriptionProvider } from '@/shared/entitlements/SubscriptionContext';
import { createMoney } from '@/shared/api/money';

/** R10 · panel-cuenta: componentes compartidos nuevos y flujos corregidos. */

const businessPlan: PlanViewModel = {
  id: 'business',
  name: 'Business',
  priceMonthly: createMoney(199000, 'COP'),
  priceAnnually: createMoney(1900000, 'COP'),
  regularPriceMonthly: createMoney(199000, 'COP'),
  regularPriceAnnually: createMoney(1900000, 'COP'),
  launchMonths: 0,
  annualDiscountPercent: 20,
  trialDays: 0,
  features: { 'bot.simulator': true, 'analytics.export': true, 'crm.pipeline': true },
  limits: { import_rows_per_job: 100000, messages_month: 10000, channels: 8, seats: 15, connectors: 6, ai_tokens: 500000 },
};

const proPlan: PlanViewModel = {
  ...businessPlan,
  id: 'pro',
  name: 'Pro',
  priceMonthly: createMoney(91000, 'COP'),
  features: { 'bot.simulator': true },
  limits: { import_rows_per_job: 50000, messages_month: 2500, channels: 4, seats: 5, connectors: 3, ai_tokens: 250000 },
};

const subscription = (status: SubscriptionViewModel['status']): SubscriptionViewModel => ({
  plan: 'pro',
  status,
  trialEndsAt: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  billingInterval: 'month',
  price: null,
  nextPrice: null,
  priceChangesAt: null,
  gracePeriodEndsAt: null,
  dataRetentionEndsAt: null,
  pendingPlan: null,
  pendingChangeAt: null,
  capabilities: { canCancel: false, canReactivate: false, planChange: { mode: 'in_place', targets: [] } },
  serverTime: new Date(),
});

const entitlements: EntitlementsViewModel = { limits: {}, features: {}, usage: {}, usageResetsAt: null };

const wrap = (children: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
    <MemoryRouter>
      <SubscriptionProvider>
        <ToastProvider>{children}</ToastProvider>
      </SubscriptionProvider>
    </MemoryRouter>
  </QueryClientProvider>
);

describe('R10 panel-cuenta: componentes compartidos', () => {
  afterEach(cleanup);

  it('PasswordInput alterna el tipo con un botón de solo icono con etiqueta y aria-pressed', () => {
    render(<PasswordInput aria-label="Clave" />);
    const input = screen.getByLabelText('Clave');
    expect(input).toHaveAttribute('type', 'password');
    const toggle = screen.getByRole('button', { name: /mostrar contraseña/i });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /ocultar contraseña/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('FormAlert anuncia el error con role alert y un id; success e info son region de estado', () => {
    render(
      <div>
        <FormAlert id="err" message="Código incorrecto" />
        <FormAlert variant="success" message="Enviado" />
      </div>,
    );
    expect(screen.getByRole('alert')).toHaveAttribute('id', 'err');
    expect(screen.getByRole('alert')).toHaveTextContent('Código incorrecto');
    expect(screen.getByRole('status')).toHaveTextContent('Enviado');
  });

  it('AuthCardHeader entrega un h1 con foco programático, progreso y subtítulo', () => {
    render(<AuthCardHeader progress="Paso 1 de 3" title="Crea tu cuenta" subtitle="Es gratis" />);
    const heading = screen.getByRole('heading', { level: 1, name: 'Crea tu cuenta' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(screen.getByText('Paso 1 de 3')).toBeInTheDocument();
    expect(screen.getByText('Es gratis')).toBeInTheDocument();
  });
});

describe('R10 panel-cuenta: suscripción', () => {
  afterEach(cleanup);

  it('planLosses compara capacidades del contrato, no el nombre del plan', () => {
    const losses = planLosses(businessPlan, proPlan);
    expect(losses.features.sort()).toEqual(['analytics.export', 'crm.pipeline']);
    expect(losses.limits.find((limit) => limit.metric === 'seats')).toEqual({ metric: 'seats', from: 15, to: 5 });
    expect(planLosses(proPlan, businessPlan)).toEqual({ features: [], limits: [] });
    expect(planLosses(undefined, proPlan)).toEqual({ features: [], limits: [] });
  });

  it.each([
    ['past_due', /no pudimos cobrar/i],
    ['trial_expired', /tu prueba gratuita terminó/i],
    ['canceled', /suscripción está cancelada/i],
    ['free', /plan gratuito/i],
  ] as const)('CurrentPlanSummary explica el estado %s sin «Aún no hay fecha de renovación»', (status, message) => {
    render(wrap(<CurrentPlanSummary plan={proPlan} subscription={subscription(status)} entitlements={entitlements} canManageBilling />));
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/aún no hay fecha de renovación/i)).toBeNull();
  });

  it('una suscripción activa sin fecha conserva el aviso de renovación', () => {
    render(wrap(<CurrentPlanSummary plan={proPlan} subscription={subscription('active')} entitlements={entitlements} canManageBilling />));
    expect(screen.getByText(/aún no hay fecha de renovación/i)).toBeInTheDocument();
  });

  it('la bajada de plan lista lo que se pierde y la subida no', () => {
    const { unmount } = render(
      wrap(<ChangePlanButton target={proPlan} interval="month" mode="in_place" effect="period_end" currentPeriodEnd={null} currentPlan={businessPlan} />),
    );
    fireEvent.click(screen.getByRole('button', { name: /pasar al plan pro/i }));
    expect(screen.getByText(/al cambiar dejarás de tener/i)).toBeInTheDocument();
    expect(screen.getByText(/exportar analítica/i)).toBeInTheDocument();
    expect(screen.getByText(/usuarios: de 15 a 5/i)).toBeInTheDocument();
    unmount();

    render(wrap(<ChangePlanButton target={businessPlan} interval="month" mode="in_place" effect="immediate" currentPeriodEnd={null} currentPlan={proPlan} />));
    fireEvent.click(screen.getByRole('button', { name: /pasar al plan business/i }));
    expect(screen.queryByText(/al cambiar dejarás de tener/i)).toBeNull();
  });

  it('sin conexión el cambio de plan queda deshabilitado', () => {
    render(wrap(<ChangePlanButton target={proPlan} interval="month" mode="in_place" effect="period_end" currentPeriodEnd={null} disabled />));
    expect(screen.getByRole('button', { name: /pasar al plan pro/i })).toBeDisabled();
  });
});

describe('R10 panel-cuenta: equipo', () => {
  afterEach(cleanup);

  const owner: TeamMemberViewModel = {
    id: 'u1', name: 'Carlos Mendoza', email: 'carlos@x.co', role: 'owner', status: 'active', availability: 'available', joinedAt: new Date('2026-01-15'),
  };
  const agent: TeamMemberViewModel = {
    id: 'u2', name: 'Mateo Giraldo', email: 'mateo@x.co', role: 'agent', status: 'active', availability: 'available', joinedAt: new Date('2026-02-10'),
  };

  it('quitar un miembro mantiene el diálogo abierto hasta la respuesta y muestra el error dentro si falla', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false }));
    const onRemove = vi.fn().mockRejectedValueOnce(new Error('fallo')).mockResolvedValueOnce(undefined);
    render(wrap(<MemberList members={[owner, agent]} currentUserId="u1" canManage onUpdateRole={vi.fn()} onRemove={onRemove} onUpdateAvailability={vi.fn()} />));

    fireEvent.click(screen.getByRole('button', { name: /eliminar a mateo giraldo del equipo/i }));
    fireEvent.change(screen.getByPlaceholderText('ELIMINAR'), { target: { value: 'ELIMINAR' } });
    fireEvent.click(screen.getByRole('button', { name: /sí, eliminar miembro/i }));

    expect(await screen.findByText(/no se pudo completar la acción/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('ELIMINAR')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sí, eliminar miembro/i }));
    await waitFor(() => expect(screen.queryByPlaceholderText('ELIMINAR')).toBeNull());
    expect(onRemove).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});

describe('R10 panel-cuenta: código de verificación', () => {
  afterEach(cleanup);

  it('tras un código inválido se vacían las casillas y el foco vuelve a la primera', async () => {
    const props = { email: 'a@b.co', isVerifying: false, errorId: 'e', onVerify: vi.fn(), onResend: vi.fn(), onChangeEmail: vi.fn() };
    const { rerender } = render(<EmailCodeStep {...props} hasError={false} />);
    const first = screen.getByLabelText(/dígito 1 de 6/i);
    fireEvent.change(first, { target: { value: '123' } });
    expect(first).toHaveValue('1');

    rerender(<EmailCodeStep {...props} hasError />);
    await waitFor(() => expect(screen.getByLabelText(/dígito 1 de 6/i)).toHaveValue(''));
    expect(screen.getByLabelText(/dígito 1 de 6/i)).toHaveFocus();
  });

  it('con etiqueta propia la salida del paso no dice «Cambiar correo»', () => {
    render(<EmailCodeStep email="a@b.co" isVerifying={false} hasError={false} errorId="e" changeLabel="Cancelar" onVerify={vi.fn()} onResend={vi.fn()} onChangeEmail={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cambiar correo/i })).toBeNull();
  });
});
