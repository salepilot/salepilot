import type { Scope } from '@salepilot/auth-rbac';
import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { notFound, tenantStateConflict, validationFailed } from '../../../shared/errors.js';
import type { Clock } from '../../auth/application/ports.js';
import { tenantStatusOf } from '../domain/metrics.js';
import { CP_TENANTS_POLICY, maskEmail, type CpTenantRecord, type TenantListQuery } from '../domain/tenants.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { requireScope } from './guard.js';
import type { AuditStore, CpTenantStore } from './ports.js';

export interface CpTenantDeps {
  tenants: CpTenantStore;
  audit: AuditStore;
  clock: Clock;
}

export interface RequestOrigin {
  ip: string;
  userAgent: string;
}

export type CpTenantView = JsonResponse<'cpTenantGet', 200>;
export type CpTenantPageView = JsonResponse<'cpTenantsList', 200>;

/** Solo datos del negocio y agregados; el correo del propietario sale enmascarado y la cuenta que actuó, solo como rol. */
export const toTenantView = (record: CpTenantRecord): CpTenantView => ({
  id: record.id,
  name: record.name,
  slug: record.slug,
  status: tenantStatusOf(record.suspension !== null, record.subscriptionStatus),
  plan: record.plan,
  usersCount: record.usersCount,
  openOrdersCount: record.openOrdersCount,
  ownerContactMasked: maskEmail(record.ownerEmail),
  suspendedAt: record.suspension ? record.suspension.at.toISOString() : null,
  suspendedReason: record.suspension ? record.suspension.reason : null,
  suspendedByRole: record.suspension ? record.suspension.byRole : null,
  createdAt: record.createdAt.toISOString(),
});

/** `null` si la cuenta ve todos los negocios; si no, los ids a los que está limitada. */
export const visibleTenantIds = (scopes: readonly Scope[]): string[] | null => {
  if (scopes.some((scope) => scope.kind === 'global')) {
    return null;
  }
  return scopes.flatMap((scope) => (scope.kind === 'tenant' ? [scope.tenantId] : []));
};

export const listTenants = async (
  deps: CpTenantDeps,
  actor: CpRequestContext,
  query: Omit<TenantListQuery, 'tenantIds'>,
): Promise<CpTenantPageView> => {
  const page = await deps.tenants.list({ ...query, tenantIds: visibleTenantIds(actor.principal.scopes) });
  return { items: page.items.map(toTenantView), page: query.page, pageSize: query.pageSize, total: page.total };
};

/** 403 si el alcance de la cuenta no cubre el negocio; 404 si no existe. */
export const getTenant = async (deps: CpTenantDeps, actor: CpRequestContext, tenantId: string): Promise<CpTenantView> => {
  requireScope(actor, 'tenant:read', { kind: 'tenant', tenantId });
  const record = await deps.tenants.get(tenantId);
  if (record === null) {
    throw notFound();
  }
  return toTenantView(record);
};

/** Motivo de 10 a 500 caracteres, sin contar espacios de los extremos. 422 con el campo. */
export const cleanReason = (value: string): string => {
  const reason = value.trim();
  if (reason.length < CP_TENANTS_POLICY.reasonMinLength || reason.length > CP_TENANTS_POLICY.reasonMaxLength) {
    throw validationFailed([
      {
        field: 'reason',
        error: `El motivo debe tener entre ${CP_TENANTS_POLICY.reasonMinLength} y ${CP_TENANTS_POLICY.reasonMaxLength} caracteres.`,
      },
    ]);
  }
  return reason;
};

/**
 * Suspende un negocio (permiso `tenant:suspend`, solo SUPER_ADMIN). Reglas: motivo obligatorio; 409 si ya estaba
 * suspendido; cierra las sesiones del negocio; un registro de Audit Log con el motivo (sin datos de personas). Nada se
 * borra: reactivar devuelve el acceso. Si el Audit Log no puede escribirse, se deshace el cambio y la operación falla.
 */
export const suspendTenant = async (
  deps: CpTenantDeps,
  actor: CpRequestContext,
  tenantId: string,
  rawReason: string,
  origin: RequestOrigin,
): Promise<CpTenantView> => {
  requireScope(actor, 'tenant:suspend', { kind: 'tenant', tenantId });
  const reason = cleanReason(rawReason);
  const before = await deps.tenants.get(tenantId);
  if (before === null) {
    throw notFound();
  }
  const now = deps.clock.now();
  const outcome = await deps.tenants.suspend(tenantId, { at: now, reason, byAccountId: actor.account.id, byRole: actor.account.role });
  if (outcome === 'not_found') {
    throw notFound();
  }
  if (outcome === 'conflict') {
    throw tenantStateConflict();
  }
  try {
    await deps.tenants.revokeSessions(tenantId, now);
    await recordAudit(deps, {
      actor: { accountId: actor.account.id, role: actor.account.role },
      action: 'tenant.suspend',
      resource: { type: 'tenant', id: tenantId, tenantId },
      origin,
      impersonationId: null,
      reason,
      summary: `Negocio suspendido; sesiones cerradas; pedidos abiertos: ${before.openOrdersCount}.`,
    });
  } catch (error) {
    await deps.tenants.activate(tenantId);
    throw error;
  }
  return getTenant(deps, actor, tenantId);
};

/** Reactiva un negocio suspendido (permiso `tenant:suspend`). 409 si ya estaba activo; un registro de Audit Log con el motivo. */
export const activateTenant = async (
  deps: CpTenantDeps,
  actor: CpRequestContext,
  tenantId: string,
  rawReason: string,
  origin: RequestOrigin,
): Promise<CpTenantView> => {
  requireScope(actor, 'tenant:suspend', { kind: 'tenant', tenantId });
  const reason = cleanReason(rawReason);
  const before = await deps.tenants.get(tenantId);
  if (before === null) {
    throw notFound();
  }
  const outcome = await deps.tenants.activate(tenantId);
  if (outcome === 'not_found') {
    throw notFound();
  }
  if (outcome === 'conflict') {
    throw tenantStateConflict();
  }
  try {
    await recordAudit(deps, {
      actor: { accountId: actor.account.id, role: actor.account.role },
      action: 'tenant.activate',
      resource: { type: 'tenant', id: tenantId, tenantId },
      origin,
      impersonationId: null,
      reason,
      summary: 'Negocio reactivado; el acceso del panel y de la tienda vuelve.',
    });
  } catch (error) {
    if (before.suspension !== null) {
      await deps.tenants.suspend(tenantId, before.suspension);
    }
    throw error;
  }
  return getTenant(deps, actor, tenantId);
};
