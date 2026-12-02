import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { notFound } from '../../../shared/errors.js';
import type { Clock } from '../../auth/application/ports.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { requireScope } from './guard.js';
import type { AuditStore, BillingLimitKey, BillingOverviewData, CpBillingPort, CpUserStore } from './ports.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';

export interface CpBillingDeps {
  billing: CpBillingPort;
  /** Solo para comprobar que el negocio existe. */
  users: Pick<CpUserStore, 'tenantInfo'>;
  audit: AuditStore;
  clock: Clock;
}

export type CpTenantBillingView = JsonResponse<'cpTenantBillingGet', 200>;

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

const toView = (data: BillingOverviewData): CpTenantBillingView => ({
  tenantId: data.tenantId,
  subscription: {
    ...data.subscription,
    trialEndsAt: iso(data.subscription.trialEndsAt),
    currentPeriodEnd: iso(data.subscription.currentPeriodEnd),
    subscribedAt: iso(data.subscription.subscribedAt),
  },
  limits: data.limits,
  usage: data.usage,
  grants: data.grants.map((grant) => ({
    id: grant.id,
    limitKey: grant.limitKey,
    extra: grant.extra,
    expiresAt: grant.expiresAt.toISOString(),
    reason: grant.reason,
    grantedByRole: roleOf(grant.grantedByRole),
    createdAt: grant.createdAt.toISOString(),
    active: grant.active,
  })),
  policy: data.policy,
});

const ROLES = ['SUPER_ADMIN', 'OPS_ADMIN', 'SUPPORT_ADMIN', 'UI_QA_ADMIN', 'DEVELOPER', 'DESIGN_ADMIN'] as const;
const roleOf = (value: string): (typeof ROLES)[number] => ROLES.find((role) => role === value) ?? 'SUPER_ADMIN';

const actorOf = (actor: CpRequestContext) => ({ accountId: actor.account.id, role: actor.account.role });

/** El negocio debe existir (404) y estar en el alcance de la cuenta (403, `requireScope`). */
const requireTenant = async (deps: CpBillingDeps, actor: CpRequestContext, permission: 'billing:read' | 'billing:write', tenantId: string): Promise<void> => {
  requireScope(actor, permission, { kind: 'tenant', tenantId });
  if ((await deps.users.tenantInfo(tenantId)) === null) {
    throw notFound();
  }
};

export const getTenantBilling = async (deps: CpBillingDeps, actor: CpRequestContext, tenantId: string): Promise<CpTenantBillingView> => {
  await requireTenant(deps, actor, 'billing:read', tenantId);
  return toView(await deps.billing.overview(tenantId));
};

const audited = async (
  deps: CpBillingDeps,
  actor: CpRequestContext,
  tenantId: string,
  origin: RequestOrigin,
  action: string,
  reason: string,
  summary: string,
  resourceId: string,
): Promise<void> => {
  await recordAudit(deps, { actor: actorOf(actor), action, resource: { type: 'billing', id: resourceId, tenantId }, origin, impersonationId: null, reason, summary });
};

export const extendTenantTrial = async (
  deps: CpBillingDeps,
  actor: CpRequestContext,
  tenantId: string,
  input: { days: number; reason: string },
  origin: RequestOrigin,
): Promise<CpTenantBillingView> => {
  await requireTenant(deps, actor, 'billing:write', tenantId);
  const reason = cleanReason(input.reason);
  const until = await deps.billing.extendTrial(tenantId, input.days);
  await audited(deps, actor, tenantId, origin, 'billing.trial_extend', reason, `Prueba extendida ${input.days} día(s) hasta el ${until.toISOString().slice(0, 10)}.`, tenantId);
  return toView(await deps.billing.overview(tenantId));
};

export const setTenantPlan = async (
  deps: CpBillingDeps,
  actor: CpRequestContext,
  tenantId: string,
  input: { plan: 'pro' | 'business'; periodDays: number; reason: string },
  origin: RequestOrigin,
): Promise<CpTenantBillingView> => {
  await requireTenant(deps, actor, 'billing:write', tenantId);
  const reason = cleanReason(input.reason);
  const end = await deps.billing.setPlan(tenantId, input.plan, input.periodDays);
  await audited(deps, actor, tenantId, origin, 'billing.plan_set', reason, `Plan ${input.plan} asignado a mano por ${input.periodDays} día(s), hasta el ${end.toISOString().slice(0, 10)} (sin cobro).`, tenantId);
  return toView(await deps.billing.overview(tenantId));
};

export const grantTenantQuota = async (
  deps: CpBillingDeps,
  actor: CpRequestContext,
  tenantId: string,
  input: { limitKey: BillingLimitKey; extra: number; expiresAt: Date; reason: string },
  origin: RequestOrigin,
): Promise<CpTenantBillingView> => {
  await requireTenant(deps, actor, 'billing:write', tenantId);
  const reason = cleanReason(input.reason);
  const grant = await deps.billing.grantQuota(tenantId, { ...input, reason, grantedByRole: actor.account.role });
  await audited(deps, actor, tenantId, origin, 'billing.quota_grant', reason, `Cupo extra: +${input.extra} en ${input.limitKey} hasta el ${input.expiresAt.toISOString().slice(0, 10)}.`, grant.id);
  return toView(await deps.billing.overview(tenantId));
};

export const revokeTenantQuota = async (
  deps: CpBillingDeps,
  actor: CpRequestContext,
  tenantId: string,
  grantId: string,
  rawReason: string,
  origin: RequestOrigin,
): Promise<CpTenantBillingView> => {
  await requireTenant(deps, actor, 'billing:write', tenantId);
  const reason = cleanReason(rawReason);
  await deps.billing.revokeQuota(tenantId, grantId);
  await audited(deps, actor, tenantId, origin, 'billing.quota_revoke', reason, 'Cupo extra retirado.', grantId);
  return toView(await deps.billing.overview(tenantId));
};
