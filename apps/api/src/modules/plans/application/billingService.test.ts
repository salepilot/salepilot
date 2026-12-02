import { describe, expect, it } from 'vitest';
import { defaultPriceBook } from '../domain/catalog.js';
import { addDays } from '../domain/periods.js';
import type { SubscriptionRecord } from '../domain/subscription.js';
import { changePlan, type BillingDeps } from './billingService.js';
import type { ChargeStore, SubscriptionStore } from './ports.js';

const NOW = new Date('2026-12-02T15:00:00.000Z');

const paid = (overrides: Partial<SubscriptionRecord> = {}): SubscriptionRecord => ({
  id: 'sub_1',
  tenantId: 'tnt_1',
  planId: 'plan_business',
  status: 'active',
  trialEndsAt: null,
  currentPeriodEnd: addDays(NOW, 20),
  cancelAtPeriodEnd: false,
  billingInterval: 'month',
  subscribedAt: addDays(NOW, -10),
  pendingPlan: null,
  pendingChangeAt: null,
  createdAt: addDays(NOW, -30),
  manual: false,
  trialExtensions: 0,
  limitBonus: {},
  lastChargeId: null,
  renewalNoticeFor: null,
  ...overrides,
});

const unused = async (): Promise<never> => {
  throw new Error('No se esperaba esta llamada.');
};

/** Servicio con lo mínimo en memoria: la bajada solo lee la suscripción, el uso y los precios, y programa el cambio. */
const setup = (record: SubscriptionRecord, usage: Record<string, number>) => {
  const scheduled: Array<{ plan: string | null; at: Date | null }> = [];
  const store: SubscriptionStore = {
    find: async () => record,
    ensureTrial: unused,
    tenantCreatedAt: unused,
    setCancelAtPeriodEnd: unused,
    applyPaidPeriod: unused,
    revokeCharge: unused,
    setPendingPlan: async (_tenantId, plan, at) => void scheduled.push({ plan, at }),
    markRenewalNotice: unused,
    listRenewalCandidates: unused,
    extendTrial: unused,
    setManualPlan: unused,
    forceState: unused,
  };
  const charges: ChargeStore = {
    insert: unused,
    findByKey: unused,
    findPending: unused,
    findByReference: unused,
    expire: unused,
    resolve: unused,
    markApplied: unused,
    listExpired: unused,
    list: unused,
  };
  const deps: BillingDeps = {
    store,
    charges,
    usage: { current: async () => usage },
    prices: { current: async () => defaultPriceBook() },
    clock: { now: () => NOW },
    gateway: { account: null, fetchTransaction: async () => null },
    returnUrl: 'http://localhost:3000/subscription',
    confirmTransactions: true,
    webhookLimiter: { hit: async () => undefined },
    notifier: { notify: async () => undefined },
  };
  return { deps, scheduled };
};

describe('cambiar a un plan más bajo', () => {
  it('se programa para el fin del periodo si el uso cabe en el plan de destino', async () => {
    const { deps, scheduled } = setup(paid(), { seats: 10, channels: 5, connectors: 5, 'booking.professionals': 5 });
    const result = await changePlan(deps, 'tnt_1', { planId: 'plan_pro' }, 'k1');
    expect(result).toEqual({ mode: 'period_end', effectiveAt: addDays(NOW, 20).toISOString(), checkoutUrl: null, amountCop: null });
    expect(scheduled).toEqual([{ plan: 'pro', at: addDays(NOW, 20) }]);
  });

  it('se bloquea con 409 plan_limit_reached si el uso actual supera algún cupo del plan de destino', async () => {
    const { deps, scheduled } = setup(paid(), { seats: 11, channels: 1 });
    await expect(changePlan(deps, 'tnt_1', { planId: 'plan_pro' }, 'k1')).rejects.toMatchObject({
      statusCode: 409,
      code: 'plan_limit_reached',
      details: { metric: 'seats', currentUsage: 11, planLimit: 10 },
    });
    expect(scheduled).toEqual([]);
  });

  it('el consumo mensual no bloquea la bajada: se reinicia antes de que rija', async () => {
    const { deps, scheduled } = setup(paid(), { messages_month: 20_000, ai_tokens: 40_000_000, seats: 3 });
    await expect(changePlan(deps, 'tnt_1', { planId: 'plan_pro' }, 'k1')).resolves.toMatchObject({ mode: 'period_end' });
    expect(scheduled).toHaveLength(1);
  });

  it('un plan asignado a mano o con el periodo vencido no se cambia: no hay suscripción de pago vigente', async () => {
    await expect(changePlan(setup(paid({ manual: true }), {}).deps, 'tnt_1', { planId: 'plan_pro' }, 'k1')).rejects.toMatchObject({ code: 'no_paid_subscription' });
    await expect(changePlan(setup(paid({ currentPeriodEnd: addDays(NOW, -1) }), {}).deps, 'tnt_1', { planId: 'plan_pro' }, 'k1')).rejects.toMatchObject({ code: 'no_paid_subscription' });
  });
});
