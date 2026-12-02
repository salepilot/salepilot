import {
  grantNotActive,
  subscriptionManagedByGateway,
  trialNotExtendable,
  validationFailed,
} from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { BILLING_ADMIN_POLICY, isGrantActive, type QuotaGrantRecord } from '../domain/adminPolicy.js';
import { LIMIT_KEYS, PLAN_ID_OF, PLAN_IDS, TRIAL_DATA_RETENTION_DAYS, type PriceBook, type LimitKey, type PaidTier, type PlanTier } from '../domain/catalog.js';
import { accessOf, toSubscriptionView, type SubscriptionStatus } from '../domain/subscription.js';
import type { QuotaGrantStore } from './ports.js';
import { loadSubscription, type PlansDeps } from './service.js';

const DAY_MS = 86_400_000;

/** Lo que el Control Plane necesita ver de la facturación de un negocio. Sin datos de pago ni de personas. */
export interface BillingOverview {
  tenantId: string;
  subscription: {
    plan: PlanTier;
    status: SubscriptionStatus;
    billingInterval: 'month' | 'year' | null;
    trialEndsAt: Date | null;
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    subscribedAt: Date | null;
    priceCop: number | null;
    nextPriceCop: number | null;
    manual: boolean;
    trialExtensions: number;
  };
  limits: Record<LimitKey, number>;
  usage: Record<LimitKey, number>;
  grants: Array<QuotaGrantRecord & { active: boolean }>;
  policy: { maxTrialExtensions: number; maxTrialExtensionDays: number; maxManualPeriodDays: number };
}

export interface BillingAdminDeps extends PlansDeps {
  grants: QuotaGrantStore;
}

/** Estado de pruebas que se ve desde el Control Plane (el estado efectivo, con el reloj del servidor). */
export type SandboxSubscriptionState = 'trial' | 'trial_expired' | 'active' | 'past_due' | 'canceled';

const dateOf = (iso: string | null): Date | null => (iso === null ? null : new Date(iso));

/** El tope de un cupo extra: el doble del límite más alto de cualquier plan (frena un cero de más). */
const grantCap = (key: LimitKey, book: PriceBook): number => 2 * Math.max(...PLAN_IDS.map((id) => book.entitlements[id].limits[key]));

export const billingOverview = async (deps: BillingAdminDeps, tenantId: string): Promise<BillingOverview> => {
  const now = deps.clock.now();
  const record = await loadSubscription(deps, tenantId);
  const book = await deps.prices.current(now);
  const view = toSubscriptionView(record, now, book);
  const access = accessOf(record, now, book);
  const measured = await deps.usage.current(tenantId, now);
  const usage = Object.fromEntries(LIMIT_KEYS.map((key) => [key, measured[key] ?? 0]));
  const grants = await deps.grants.list(tenantId);
  return {
    tenantId,
    subscription: {
      plan: view.plan,
      status: view.status,
      billingInterval: view.billingInterval,
      trialEndsAt: dateOf(view.trialEndsAt),
      currentPeriodEnd: dateOf(view.currentPeriodEnd),
      cancelAtPeriodEnd: view.cancelAtPeriodEnd,
      subscribedAt: record.subscribedAt,
      priceCop: view.priceCop,
      nextPriceCop: view.nextPriceCop,
      manual: record.manual,
      trialExtensions: record.trialExtensions,
    },
    limits: access.limits,
    usage: { messages_month: 0, channels: 0, seats: 0, connectors: 0, ai_tokens: 0, import_rows_per_job: 0, bookings_month: 0, 'booking.professionals': 0, ...usage },
    grants: grants.map((grant) => ({ ...grant, active: isGrantActive(grant, now) })),
    policy: {
      maxTrialExtensions: BILLING_ADMIN_POLICY.maxTrialExtensions,
      maxTrialExtensionDays: BILLING_ADMIN_POLICY.maxTrialExtensionDays,
      maxManualPeriodDays: BILLING_ADMIN_POLICY.maxManualPeriodDays,
    },
  };
};

/**
 * Extiende la prueba (solo un negocio que no paga). Se puede extender una prueba vencida mientras no pase la retención de
 * datos (90 días); máximo 3 extensiones por negocio y 14 días cada una. Devuelve el nuevo fin.
 */
export const extendTrial = async (deps: BillingAdminDeps, tenantId: string, days: number): Promise<Date> => {
  if (!Number.isInteger(days) || days < 1 || days > BILLING_ADMIN_POLICY.maxTrialExtensionDays) {
    throw validationFailed([{ field: 'days', error: `Son de 1 a ${BILLING_ADMIN_POLICY.maxTrialExtensionDays} días.` }]);
  }
  const now = deps.clock.now();
  const record = await loadSubscription(deps, tenantId);
  if (record.status !== 'trialing' || record.trialEndsAt === null) {
    throw trialNotExtendable('El negocio ya paga o canceló: no tiene una prueba que extender.');
  }
  if (now.getTime() - record.trialEndsAt.getTime() > TRIAL_DATA_RETENTION_DAYS * DAY_MS) {
    throw trialNotExtendable(`La prueba venció hace más de ${TRIAL_DATA_RETENTION_DAYS} días (retención de datos): no se puede reactivar.`);
  }
  if (record.trialExtensions >= BILLING_ADMIN_POLICY.maxTrialExtensions) {
    throw trialNotExtendable(`Este negocio ya tuvo ${BILLING_ADMIN_POLICY.maxTrialExtensions} extensiones de prueba.`);
  }
  const base = Math.max(now.getTime(), record.trialEndsAt.getTime());
  const next = new Date(base + days * DAY_MS);
  if (!(await deps.store.extendTrial(tenantId, next, BILLING_ADMIN_POLICY.maxTrialExtensions))) {
    throw trialNotExtendable('El estado de la suscripción cambió mientras la revisabas. Recarga e inténtalo de nuevo.');
  }
  return next;
};

/**
 * Asigna Pro o Business a mano por N días (cortesía o ajuste de soporte, sin cobro). La suscripción queda marcada como manual
 * y vence por el reloj del servidor. No reemplaza una suscripción que cobra la pasarela. Devuelve el fin del periodo.
 */
export const setManualPlan = async (deps: BillingAdminDeps, tenantId: string, plan: PaidTier, periodDays: number): Promise<Date> => {
  if (!Number.isInteger(periodDays) || periodDays < 1 || periodDays > BILLING_ADMIN_POLICY.maxManualPeriodDays) {
    throw validationFailed([{ field: 'periodDays', error: `Son de 1 a ${BILLING_ADMIN_POLICY.maxManualPeriodDays} días.` }]);
  }
  await loadSubscription(deps, tenantId);
  const now = deps.clock.now();
  const end = new Date(now.getTime() + periodDays * DAY_MS);
  if (!(await deps.store.setManualPlan(tenantId, { planId: PLAN_ID_OF[plan], subscribedAt: now, currentPeriodEnd: end }))) {
    throw subscriptionManagedByGateway();
  }
  return end;
};

export const grantQuota = async (
  deps: BillingAdminDeps,
  tenantId: string,
  input: { limitKey: LimitKey; extra: number; expiresAt: Date; reason: string; grantedByRole: string },
): Promise<QuotaGrantRecord> => {
  const now = deps.clock.now();
  const cap = grantCap(input.limitKey, await deps.prices.current(now));
  if (!Number.isInteger(input.extra) || input.extra < 1 || input.extra > cap) {
    throw validationFailed([{ field: 'extra', error: `El cupo extra va de 1 a ${cap}.` }]);
  }
  if (input.expiresAt.getTime() <= now.getTime() || input.expiresAt.getTime() > now.getTime() + BILLING_ADMIN_POLICY.maxGrantDays * DAY_MS) {
    throw validationFailed([{ field: 'expiresAt', error: `La fecha debe ser futura y dentro de ${BILLING_ADMIN_POLICY.maxGrantDays} días.` }]);
  }
  if ((await deps.grants.countActive(tenantId, now)) >= BILLING_ADMIN_POLICY.maxActiveGrants) {
    throw validationFailed([{ field: 'limitKey', error: `Un negocio puede tener hasta ${BILLING_ADMIN_POLICY.maxActiveGrants} cupos extra vigentes.` }]);
  }
  const grant: QuotaGrantRecord = { id: newId('qg'), tenantId, ...input, createdAt: now, revokedAt: null };
  await deps.grants.insert(grant);
  return grant;
};

export const revokeQuota = async (deps: BillingAdminDeps, tenantId: string, grantId: string): Promise<void> => {
  if (!(await deps.grants.revoke(tenantId, grantId, deps.clock.now()))) {
    throw grantNotActive();
  }
};

