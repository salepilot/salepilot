import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { ToastProvider } from '@/shared/ui';
import { TrialBanner } from '@/shared/ui/organisms/TrialManagerBanner';
import { TrialStatus } from '@/shared/ui/organisms/TrialStatus';
import { SubscriptionProvider, EntitlementsProvider, useSubscription, Gate, evaluatePermission, type UserRole } from '@/shared/entitlements';
import { SubscriptionPage } from '@/features/billing/pages/Subscription';

const rbac = vi.hoisted(() => ({ role: 'owner' as UserRole }));

vi.mock('@/shared/entitlements', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/entitlements')>();
  return {
    ...original,
    useRBAC: () => ({
      user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: rbac.role, tenantId: 'ten_1' },
    }),
  };
});

const makeWrapper = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ToastProvider>
          <SubscriptionProvider>{children}</SubscriptionProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('Entitlements: permisos por rol y plan', () => {
  const allFeatures = () => true;
  const actions = ['manage_team', 'billing:manage', 'manage_bots', 'edit_catalog', 'delete_product', 'reply_chats', 'take_conversations', 'see_full_pii', 'sync_odoo'] as const;

  it('denies every action when there is no confirmed role (least privilege)', () => {
    for (const action of actions) {
      expect(evaluatePermission(null, false, allFeatures, action).allowed).toBe(false);
    }
  });

  it('lets the owner and the admin manage the plan, but not an agent', () => {
    expect(evaluatePermission('owner', false, allFeatures, 'billing:manage').allowed).toBe(true);
    expect(evaluatePermission('admin', false, allFeatures, 'billing:manage').allowed).toBe(true);
    const agent = evaluatePermission('agent', false, allFeatures, 'billing:manage');
    expect(agent.allowed).toBe(false);
    expect(agent.reasonKey).toBe('entitlements.reasons.billingRole');
  });

  it('lets the owner manage the team once the trial is over, and blocks the trial', () => {
    expect(evaluatePermission('owner', false, allFeatures, 'manage_team').allowed).toBe(true);
    const trial = evaluatePermission('owner', true, allFeatures, 'manage_team');
    expect(trial.allowed).toBe(false);
    expect(trial.isPlanRestricted).toBe(true);
  });

  it('keeps a viewer read-only', () => {
    for (const action of ['reply_chats', 'take_conversations', 'see_full_pii', 'edit_catalog', 'manage_bots'] as const) {
      expect(evaluatePermission('viewer', false, allFeatures, action).allowed).toBe(false);
    }
  });
});

/** Límites del plan Gratuito para las pruebas que necesitan recorrer la prueba gratuita. */
const FREE_LIMITS = { messages_month: 500, channels: 2, seats: 5, connectors: 1, ai_tokens: 1_000_000, import_rows_per_job: 5000 };

const useFreeTrial = () => {
  db.billingSubscription = {
    ...db.billingSubscription,
    plan: 'free',
    status: 'trialing',
    trialEndsAt: new Date(Date.now() + 3 * 86400000).toISOString(),
    currentPeriodEnd: null,
  };
  db.billingEntitlements = { ...db.billingEntitlements, limits: { ...FREE_LIMITS } };
  updateDevState({ subscriptionStatus: 'trialing', usagePercentage: 25 });
};

describe('Entitlements: el servidor es la fuente de verdad', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
    rbac.role = 'owner';
  });

  it('grants nothing and invents no limit outside the provider', () => {
    const { result } = renderHook(() => useSubscription());
    expect(result.current.status).toBeNull();
    expect(result.current.plan).toBeNull();
    expect(result.current.hasFeature('bot.simulator')).toBe(false);
    expect(result.current.getLimit('messages_month')).toBeNull();
    expect(result.current.trialDaysRemaining).toBe(0);
  });

  it('reflects features, limits and usage exactly as the server sends them', async () => {
    const { result } = renderHook(() => useSubscription(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.entitlements).not.toBeNull());
    expect(result.current.hasFeature('bot.simulator')).toBe(true);
    expect(result.current.hasFeature('analytics.export')).toBe(true);
    expect(result.current.hasFeature('odoo_sync')).toBe(true);
    expect(result.current.getLimit('messages_month')).toMatchObject({ limit: 25000, used: 3750, percentage: 15 });
    expect(result.current.getLimit('metrica_inexistente')).toBeNull();
  });

  it('does not grant features when the server fails (no optimistic access)', async () => {
    server.use(http.get('/api/v1/billing/entitlements', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'r' }, { status: 500 })));
    const { result } = renderHook(() => useSubscription(), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.subscription).not.toBeNull());
    expect(result.current.hasFeature('bot.simulator')).toBe(false);
    expect(result.current.entitlements).toBeNull();
  });

  it('Gate shows the content for an included feature and the lock for an excluded one', async () => {
    server.use(
      http.get('/api/v1/billing/entitlements', () =>
        HttpResponse.json({ features: { 'bot.simulator': true, 'analytics.export': false }, limits: { messages_month: 100 }, usage: { messages_month: 1 } }),
      ),
    );
    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <Gate feature="bot.simulator">
          <p>Simulador visible</p>
        </Gate>
        <Gate feature="analytics.export">
          <p>Exportación visible</p>
        </Gate>
      </Wrapper>,
    );
    expect(await screen.findByText('Simulador visible')).toBeInTheDocument();
    expect(await screen.findByText(/incluido en pro/i)).toBeInTheDocument();
    expect(screen.queryByText('Exportación visible')).toBeNull();
    expect(screen.getByRole('link', { name: /ver planes y mejorar/i })).toHaveAttribute('href', '/subscription');
  });
});

describe('Aviso de plan', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    localStorage.removeItem('salepilot.ui.trial-status.card');
  });

  it('shows nothing until the server says which plan state applies', () => {
    const client = new QueryClient();
    const { container } = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <TrialBanner />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  const renderTrial = (daysLeft: number, ui: ReactNode) => {
    server.use(
      http.get('/api/v1/billing/subscription', () =>
        HttpResponse.json({
          ...db.billingSubscription,
          status: 'trialing',
          trialEndsAt: new Date(Date.now() + daysLeft * 86400000 - 60000).toISOString(),
          serverTime: new Date().toISOString(),
        }),
      ),
    );
    const Wrapper = makeWrapper();
    const user = { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: rbac.role, tenantId: 'ten_1' };
    return render(
      <Wrapper>
        <EntitlementsProvider user={user} isAuthenticated subscription={{ plan: null, isTrialActive: true, hasFeature: () => true }}>
          <StatusProbe />
          {ui}
        </EntitlementsProvider>
      </Wrapper>,
    );
  };

  const StatusProbe = () => <p data-testid="plan-status">{useSubscription().status}</p>;

  it('does not repeat the running trial in the top strip (it lives in the navigation footer)', async () => {
    renderTrial(2, <TrialBanner />);
    await waitFor(() => expect(screen.getByTestId('plan-status')).toHaveTextContent('trialing'));
    expect(screen.queryByText(/prueba gratuita/i)).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows the trial card with days, end date and the plan button for the owner', async () => {
    rbac.role = 'owner';
    renderTrial(2, <TrialStatus />);
    const toggle = await screen.findByRole('button', { name: /^prueba gratuita 2 d$/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('2 d')).toBeVisible();
    expect(screen.getByText(/quedan 2 días/i)).not.toBeVisible();

    fireEvent.click(toggle);

    expect(screen.getByText(/quedan 2 días/i)).toBeVisible();
    expect(screen.getByText(/termina el/i)).toBeVisible();
    expect(screen.getByRole('link', { name: /elegir plan/i })).toHaveAttribute('href', '/subscription');
    expect(screen.queryByRole('button', { name: /cerrar/i })).toBeNull();
  });

  it('says it is the last day with no alarm wording', async () => {
    rbac.role = 'owner';
    renderTrial(1, <TrialStatus />);
    expect(await screen.findByText('Último día')).toBeVisible();
  });

  it('shows the state without a plan button when the role cannot manage the plan', async () => {
    rbac.role = 'agent';
    renderTrial(2, <TrialStatus />);
    expect(await screen.findByText(/quedan 2 días/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /elegir plan/i })).toBeNull();
  });

  it('keeps an icon link with the full text when the sidebar is collapsed', async () => {
    rbac.role = 'owner';
    renderTrial(2, <TrialStatus collapsed />);
    const link = await screen.findByRole('link', { name: /prueba gratuita.*quedan 2 días/i });
    expect(link).toHaveAttribute('href', '/subscription');
  });

  it('shows a subscription icon with the plan state when the sidebar is collapsed and there is no trial', async () => {
    rbac.role = 'owner';
    server.use(
      http.get('/api/v1/billing/subscription', () =>
        HttpResponse.json({ ...db.billingSubscription, status: 'active', serverTime: new Date().toISOString() }),
      ),
    );
    const Wrapper = makeWrapper();
    const user = { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: rbac.role, tenantId: 'ten_1' };
    render(
      <Wrapper>
        <EntitlementsProvider user={user} isAuthenticated subscription={{ plan: null, isTrialActive: false, hasFeature: () => true }}>
          <TrialStatus collapsed />
          <TrialStatus />
        </EntitlementsProvider>
      </Wrapper>,
    );
    const link = await screen.findByRole('link', { name: /suscripción: activo/i });
    expect(link).toHaveAttribute('href', '/subscription');
    // El pie de navegación muestra la tarjeta; la cabecera no lleva el estado del plan.
    fireEvent.click(screen.getByRole('button', { name: /^activo$/i }));
    expect(screen.getByRole('link', { name: 'Ver plan' })).toHaveAttribute('href', '/subscription');
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('renders nothing for plans that are not in trial', async () => {
    rbac.role = 'owner';
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TrialStatus />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('warns about an expired trial using the server state and links to the plans', async () => {
    rbac.role = 'owner';
    server.use(
      http.get('/api/v1/billing/subscription', () =>
        HttpResponse.json({ ...db.billingSubscription, status: 'trial_expired', serverTime: new Date().toISOString() }),
      ),
    );
    const Wrapper = makeWrapper();
    const user = { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: rbac.role, tenantId: 'ten_1' };
    render(
      <Wrapper>
        <EntitlementsProvider user={user} isAuthenticated subscription={{ plan: null, isTrialActive: false, hasFeature: () => true }}>
          <TrialBanner />
        </EntitlementsProvider>
      </Wrapper>,
    );
    expect(await screen.findByText(/tu prueba gratuita ha finalizado/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver opciones/i })).toHaveAttribute('href', '/subscription');
    expect(screen.queryByRole('button', { name: /cerrar/i })).toBeNull();
  });

  it('starts minimized, lets the user expand the trial card and remembers the preference', async () => {
    rbac.role = 'owner';
    localStorage.removeItem('salepilot.ui.trial-status.card');
    renderTrial(2, <TrialStatus />);
    const toggle = await screen.findByRole('button', { name: /^prueba gratuita 2 d$/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', 'trial-status-card-detail');
    expect(screen.getByText(/quedan 2 días/i)).not.toBeVisible();
    expect(screen.getByText('2 d')).toBeVisible();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/quedan 2 días/i)).toBeVisible();
    expect(localStorage.getItem('salepilot.ui.trial-status.card')).toBe('expanded');

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText(/quedan 2 días/i)).not.toBeVisible();
    expect(screen.getByText('2 d')).toBeVisible();
    expect(toggle).toHaveAccessibleName(/prueba gratuita 2 d/i);
    expect(localStorage.getItem('salepilot.ui.trial-status.card')).toBe('minimized');

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/quedan 2 días/i)).toBeVisible();
    localStorage.removeItem('salepilot.ui.trial-status.card');
  });

  it('starts minimized when the preference was saved earlier', async () => {
    rbac.role = 'owner';
    localStorage.setItem('salepilot.ui.trial-status.card', 'minimized');
    renderTrial(2, <TrialStatus />);
    const toggle = await screen.findByRole('button', { name: /prueba gratuita/i });
    await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
    expect(screen.getByText(/quedan 2 días/i)).not.toBeVisible();
    localStorage.removeItem('salepilot.ui.trial-status.card');
  });
});

/** El esqueleto ya lleva el `h1` real: se espera a que termine la carga para no tomar el del esqueleto. */
const findLoadedHeading = async () => {
  await waitFor(() => expect(screen.queryByRole('status', { busy: true })).toBeNull());
  return screen.findByRole('heading', { level: 1, name: /planes y consumo/i });
};

describe('Página de planes y consumo', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    rbac.role = 'owner';
  });

  const renderPage = () => {
    const Wrapper = makeWrapper();
    return render(
      <Wrapper>
        <SubscriptionPage />
      </Wrapper>,
    );
  };

  it('shows the real usage and the plans from the server, with no invented numbers', async () => {
    renderPage();
    expect(await findLoadedHeading()).toBeInTheDocument();
    expect(await screen.findByRole('meter', { name: /mensajes al mes/i })).toHaveAttribute('aria-valuetext', expect.stringMatching(/3\.750.*25\.000 mensajes/i));
    expect(screen.getByRole('meter', { name: /usuarios/i })).toHaveAttribute('aria-valuetext', expect.stringMatching(/4.*20 asesores/i));
    expect(screen.queryByText(/850|2\.100/)).toBeNull();
    expect(screen.getAllByRole('heading', { level: 3 }).some((node) => /pro/i.test(node.textContent ?? ''))).toBe(true);
  });

  it('shows the token consumption on the current plan and only the limits on the others', async () => {
    renderPage();
    await findLoadedHeading();
    expect(await screen.findByRole('meter', { name: /tokens de ia/i })).toHaveAttribute('aria-valuetext', expect.stringMatching(/50.000.000 tokens/i));
    expect(screen.getAllByRole('meter')).toHaveLength(5);
    expect(screen.queryByText(/historial de consumo diario/i)).toBeNull();
  });

  it('offers Pro and Business from the trial and shows no charge history, because the trial has no charges', async () => {
    useFreeTrial();
    renderPage();
    await findLoadedHeading();
    expect(await screen.findByRole('button', { name: /pasar al plan pro/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pasar al plan business/i })).toBeInTheDocument();
    expect(screen.queryByText(/pagado/i)).toBeNull();
  });

  it('shows the charge history of a paid plan to who manages billing', async () => {
    db.billingSubscription = { ...db.billingSubscription, plan: 'pro', trialEndsAt: null };
    updateDevState({ subscriptionStatus: 'active' });
    renderPage();
    await findLoadedHeading();
    expect(await screen.findByRole('heading', { name: /historial de cobros/i })).toBeInTheDocument();
    expect(await screen.findAllByText(/pagado/i)).toHaveLength(2);
  });

  it('changes between paid plans through the server, with an idempotency key', async () => {
    db.billingSubscription = { ...db.billingSubscription, plan: 'pro', trialEndsAt: null };
    updateDevState({ subscriptionStatus: 'active' });
    let key: string | null = null;
    server.use(
      http.post('/api/v1/billing/subscription/change-plan', ({ request }) => {
        key = request.headers.get('Idempotency-Key');
        return HttpResponse.json({ mode: 'immediate', effectiveAt: new Date().toISOString() });
      }),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /pasar al plan business/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /cambiar a business/i }));
    await waitFor(() => expect(key).toBeTruthy());
  });

  it('shows the price and when the change applies before confirming, and keeps the billing period', async () => {
    db.billingSubscription = { ...db.billingSubscription, plan: 'pro', trialEndsAt: null };
    updateDevState({ subscriptionStatus: 'active' });
    renderPage();
    expect(await screen.findByRole('heading', { level: 2, name: /tu plan: pro/i })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /anual/i })).toBeNull();
    expect(screen.getByText(/tu cobro es al mes/i)).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /pasar al plan business/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/se cobra hoy la diferencia del periodo actual/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/390.000|136.500/)).toBeInTheDocument();
    expect(within(dialog).getByText(/se cobra al mes, igual que tu suscripción actual/i)).toBeInTheDocument();
  });

  it('says on which date the access ends before cancelling', async () => {
    db.billingSubscription = { ...db.billingSubscription, status: 'active', currentPeriodEnd: '2026-12-15T00:00:00Z' };
    server.use(http.get('/api/v1/billing/subscription', () => HttpResponse.json({ ...db.billingSubscription, status: 'active', serverTime: new Date().toISOString() })));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^cancelar suscripción$/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/conservarás el acceso hasta el .*2026/i)).toBeInTheDocument();
  });

  it('explains to who cannot manage billing why there is no button, and hides the charges', async () => {
    rbac.role = 'agent';
    renderPage();
    await findLoadedHeading();
    expect(await screen.findByText(/solo el propietario o un administrador puede cambiar el plan/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /historial de cobros/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /pasar al plan/i })).toBeNull();
  });

  it('shows launch and later prices, the annual discount and never the cost or margin', async () => {
    useFreeTrial();
    renderPage();
    await findLoadedHeading();
    expect(await screen.findByText(/prueba de 3 días, sin tarjeta/i)).toBeInTheDocument();
    expect(screen.getAllByText(/91.000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/durante 3 meses.+136.500.mes/i)).toBeInTheDocument();
    expect(screen.getByText(/durante 3 meses.+390.000.mes/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /anual/i }));
    expect(screen.getAllByText(/1.201.200/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/renovación.+1.310.400.año/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('radio', { name: /ahorra 20 %/i })).toBeInTheDocument();
    expect(screen.queryByText(/costo|margen|1,30|1,5/i)).toBeNull();
  });

  it('shows the error with request id and retries', async () => {
    server.use(
      http.get('/api/v1/billing/subscription', () => HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_plan_1' }, { status: 500 }), { once: true }),
    );
    renderPage();
    expect(await screen.findByText(/req_plan_1/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('heading', { level: 3, name: /^pro$/i })).toBeInTheDocument();
  });

  it('does not offer a trial extension: the trial lasts 3 days at most', async () => {
    renderPage();
    await findLoadedHeading();
    expect(screen.queryByRole('button', { name: /solicitar más días de prueba/i })).toBeNull();
  });

  it('asks for confirmation before scheduling the cancellation', async () => {
    db.billingSubscription = { ...db.billingSubscription, status: 'active' };
    server.use(http.get('/api/v1/billing/subscription', () => HttpResponse.json({ ...db.billingSubscription, status: 'active', serverTime: new Date().toISOString() })));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^cancelar suscripción$/i }));
    const dialog = await screen.findByRole('dialog');
    expect(db.billingSubscription.cancelAtPeriodEnd).toBe(false);
    fireEvent.click(within(dialog).getByRole('button', { name: /^cancelar suscripción$/i }));
    await waitFor(() => expect(db.billingSubscription.cancelAtPeriodEnd).toBe(true));
  });

  it('hides plan changes and subscription actions from an agent', async () => {
    rbac.role = 'agent';
    renderPage();
    await findLoadedHeading();
    expect(screen.queryByRole('button', { name: /solicitar más días de prueba/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /pasar al plan/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /cancelar suscripción/i })).toBeNull();
  });
});
