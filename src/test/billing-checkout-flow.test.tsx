import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { ToastProvider } from '@/shared/ui';
import { SubscriptionProvider, type UserRole } from '@/shared/entitlements';
import { SubscriptionPage } from '@/features/billing/pages/Subscription';
import { CheckoutReturnBanner } from '@/features/billing/components/CheckoutReturnBanner';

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

const makeWrapper = (initialEntry = '/') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ToastProvider>
          <SubscriptionProvider>{children}</SubscriptionProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

const renderPage = (initialEntry = '/') => {
  const Wrapper = makeWrapper(initialEntry);
  return render(
    <Wrapper>
      <SubscriptionPage />
    </Wrapper>,
  );
};

const NOW = '2026-12-02T15:00:00Z';
const DAY_MS = 86_400_000;
const days = (count: number) => new Date(Date.parse(NOW) + count * DAY_MS).toISOString();

/** El servidor es quien decide el estado: cada prueba lo fija como lo respondería. */
const serveSubscription = (overrides: Record<string, unknown>) => {
  db.billingSubscription = { ...db.billingSubscription, plan: 'pro', billingInterval: 'month', trialEndsAt: null, serverTime: NOW, ...overrides };
  updateDevState({ subscriptionStatus: 'active' });
  server.use(http.get('/api/v1/billing/subscription', () => HttpResponse.json({ ...db.billingSubscription, serverTime: NOW })));
};

describe('Suscripción: renovar, pagar la diferencia y volver de la pasarela', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    rbac.role = 'owner';
  });

  it('con el periodo vencido (gracia) ofrece renovar el plan que sigue y dice hasta cuándo hay acceso', async () => {
    serveSubscription({ status: 'past_due', currentPeriodEnd: days(-1), gracePeriodEndsAt: days(2) });
    renderPage();
    expect(await screen.findByRole('heading', { level: 2, name: /tu plan: pro/i })).toBeInTheDocument();
    expect(screen.getByText(/tu periodo venció\. renueva antes del .*2026/i)).toBeInTheDocument();
    // En gracia solo se ofrece renovar el plan que sigue, no cambiar de plan.
    expect(screen.queryByRole('button', { name: /pasar al plan business/i })).toBeNull();
    // «Reactivar» es solo para la cancelación programada.
    expect(screen.queryByRole('button', { name: /reactivar suscripción/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /renovar plan/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /ver total y continuar/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/no almacena ni solicita datos de tarjeta/i)).toBeInTheDocument();
  });

  it('dentro de los 7 días previos al fin del periodo ofrece renovar; antes no (la hora es la del servidor)', async () => {
    serveSubscription({ status: 'active', currentPeriodEnd: days(5) });
    const first = renderPage();
    expect(await screen.findByRole('button', { name: /renovar plan/i })).toBeInTheDocument();
    first.unmount();

    serveSubscription({ status: 'active', currentPeriodEnd: days(20) });
    renderPage();
    await screen.findByRole('heading', { level: 2, name: /tu plan: pro/i });
    expect(screen.queryByRole('button', { name: /renovar plan/i })).toBeNull();
  });

  it('con una bajada programada renueva el plan de destino', async () => {
    serveSubscription({ plan: 'business', status: 'active', currentPeriodEnd: days(3), pendingPlan: 'pro', pendingChangeAt: days(3) });
    const calls: unknown[] = [];
    server.use(
      http.post('/api/v1/billing/checkout-sessions', async ({ request }) => {
        calls.push(await request.json());
        return HttpResponse.json({ code: 'service_unavailable', message: 'Los pagos aún no están habilitados.', requestId: 'req_1' }, { status: 503 });
      }),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /renovar plan/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /ver total y continuar/i }));
    await waitFor(() => expect(calls).toEqual([{ planId: 'plan_pro', interval: 'month' }]));
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
  });

  it('muestra la cotización final del servidor antes de continuar a la pasarela', async () => {
    serveSubscription({ plan: 'free', status: 'trialing', billingInterval: null, currentPeriodEnd: null });
    server.use(
      http.post('http://localhost:3000/api/v1/billing/checkout-sessions', () =>
        HttpResponse.json({ url: 'https://checkout.wompi.co/p/?reference=SP-test', amountCop: 72_800 }),
      ),
    );
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /pasar al plan pro/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /ver total y continuar/i }));

    expect(await within(dialog).findByText(/72\.800/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /ir a pagar/i })).toBeInTheDocument();
  });

  it('terminada la suscripción, cualquier plan de pago se puede contratar de nuevo', async () => {
    serveSubscription({ status: 'canceled', currentPeriodEnd: days(-10) });
    renderPage();
    await screen.findByRole('heading', { level: 2, name: /tu plan: pro/i });
    expect(await screen.findByRole('button', { name: /pasar al plan pro/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pasar al plan business/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reactivar suscripción/i })).toBeNull();
  });

  it('una subida con cobro no cambia el plan en pantalla: una pasarela fuera de la lista se rechaza', async () => {
    serveSubscription({ status: 'active', currentPeriodEnd: days(20) });
    server.use(
      http.post('/api/v1/billing/subscription/change-plan', () =>
        HttpResponse.json({ mode: 'immediate', effectiveAt: NOW, checkoutUrl: 'https://pasarela-falsa.example.com/pagar', amountCop: 142_500 }),
      ),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /pasar al plan business/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/se cobra hoy la diferencia del periodo actual en la pasarela/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /cambiar a business/i }));
    expect(await screen.findByText(/no está en la lista de dominios permitidos/i)).toBeInTheDocument();
  });
});

describe('Aviso al volver de la pasarela', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
  });

  const renderBanner = (entry: string) => {
    const Wrapper = makeWrapper(entry);
    return render(
      <Wrapper>
        <CheckoutReturnBanner />
      </Wrapper>,
    );
  };
  const invoices = (status: 'paid' | 'open' | 'failed' | 'refunded') =>
    server.use(http.get('/api/v1/billing/invoices', () => HttpResponse.json({ items: [{ id: 'chg_1', issuedAt: NOW, amountCop: 91_000, status, documentUrl: null }], nextCursor: null })));

  it('no muestra nada si no se vuelve de la pasarela', async () => {
    renderBanner('/subscription');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('confirma el pago solo cuando el servidor lo registra como pagado', async () => {
    invoices('open');
    renderBanner('/subscription?checkout=SP-abc');
    expect(await screen.findByText(/estamos confirmando tu pago/i)).toBeInTheDocument();
    expect(screen.queryByText(/pago recibido/i)).toBeNull();
  });

  it('muestra el pago recibido', async () => {
    invoices('paid');
    renderBanner('/subscription?checkout=SP-abc');
    expect(await screen.findByText(/pago recibido\. tu plan ya está al día/i)).toBeInTheDocument();
  });

  it('avisa si el pago no se completó y permite cerrar el aviso', async () => {
    invoices('failed');
    renderBanner('/subscription?checkout=SP-abc');
    expect(await screen.findByText(/el pago no se completó/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cerrar aviso/i }));
    await waitFor(() => expect(screen.queryByText(/el pago no se completó/i)).toBeNull());
  });
});
