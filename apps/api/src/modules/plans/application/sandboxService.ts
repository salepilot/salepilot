import { isGrantActive } from '../domain/adminPolicy.js';
import { TRIAL_DAYS } from '../domain/catalog.js';
import { effectiveStatus } from '../domain/subscription.js';
import type { SandboxSubscriptionState } from './adminService.js';
import type { ForcedSubscriptionFields } from './ports.js';
import { loadSubscription } from './service.js';
import type { BillingAdminDeps } from './adminService.js';

const DAY_MS = 86_400_000;

/** El estado de la suscripción de un negocio de pruebas, con el reloj del servidor. */
export const sandboxStateOf = async (deps: BillingAdminDeps, tenantId: string): Promise<SandboxSubscriptionState> => {
  const status = effectiveStatus(await loadSubscription(deps, tenantId), deps.clock.now());
  return status === 'trialing' ? 'trial' : status;
};

/** `true` si la cobra la pasarela: activa o en mora, de pago y no asignada a mano. */
export const isGatewayManaged = async (deps: BillingAdminDeps, tenantId: string): Promise<boolean> => {
  const record = await loadSubscription(deps, tenantId);
  return (record.status === 'active' || record.status === 'past_due') && !record.manual && record.billingInterval !== null;
};

const fieldsFor = (state: SandboxSubscriptionState, now: Date): ForcedSubscriptionFields => {
  const base = { cancelAtPeriodEnd: false, manual: true, trialExtensions: 0 } as const;
  switch (state) {
    case 'trial':
      return { ...base, planId: 'plan_free', status: 'trialing', trialEndsAt: new Date(now.getTime() + TRIAL_DAYS * DAY_MS), currentPeriodEnd: null, subscribedAt: null, billingInterval: null, manual: false };
    case 'trial_expired':
      return { ...base, planId: 'plan_free', status: 'trialing', trialEndsAt: new Date(now.getTime() - DAY_MS), currentPeriodEnd: null, subscribedAt: null, billingInterval: null, manual: false };
    case 'active':
      return { ...base, planId: 'plan_pro', status: 'active', trialEndsAt: null, currentPeriodEnd: new Date(now.getTime() + 30 * DAY_MS), subscribedAt: now, billingInterval: 'month' };
    case 'past_due':
      return { ...base, planId: 'plan_pro', status: 'past_due', trialEndsAt: null, currentPeriodEnd: new Date(now.getTime() - 2 * DAY_MS), subscribedAt: new Date(now.getTime() - 40 * DAY_MS), billingInterval: 'month' };
    case 'canceled':
      return { ...base, planId: 'plan_pro', status: 'canceled', trialEndsAt: null, currentPeriodEnd: new Date(now.getTime() - DAY_MS), subscribedAt: new Date(now.getTime() - 40 * DAY_MS), billingInterval: 'month' };
  }
};

/** Fuerza el estado. Solo se llama sobre un negocio etiquetado como de pruebas (lo comprueba el Control Plane). */
export const setSandboxState = async (deps: BillingAdminDeps, tenantId: string, state: SandboxSubscriptionState): Promise<void> => {
  await loadSubscription(deps, tenantId);
  await deps.store.forceState(tenantId, fieldsFor(state, deps.clock.now()));
};

/** Prueba nueva y sin cupos extra vigentes. */
export const resetSandbox = async (deps: BillingAdminDeps, tenantId: string): Promise<void> => {
  const now = deps.clock.now();
  await setSandboxState(deps, tenantId, 'trial');
  for (const grant of await deps.grants.list(tenantId)) {
    if (isGrantActive(grant, now)) {
      await deps.grants.revoke(tenantId, grant.id, now);
    }
  }
};
