import { canAssignTenantRole, type Scope } from '@salepilot/auth-rbac';
import type { JsonResponse } from '../../../shared/contractTypes.js';
import type { Clock } from '../../../shared/clock.js';
import { forbidden, lastOwner, notFound } from '../../../shared/errors.js';
import { maskEmail } from '../domain/tenants.js';
import type { CpRequestContext } from '../domain/types.js';
import type { CpUserRecord, TenantRole, UserListQuery } from '../domain/users.js';
import { recordAudit } from './audit.js';
import { requireScope } from './scope.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';
import type { AuditStore, CpUserStore } from './ports.js';

export interface CpUserDeps {
  users: CpUserStore;
  audit: AuditStore;
  clock: Clock;
}

export type CpUserView = JsonResponse<'cpUserRoleChange', 200>;
export type CpUserPageView = JsonResponse<'cpUsersList', 200>;

/** El correo sale enmascarado: el Control Plane no ve datos personales completos. */
export const toUserView = (record: CpUserRecord): CpUserView => ({
  id: record.id,
  emailMasked: maskEmail(record.email) ?? '***',
  fullName: record.fullName,
  status: record.status,
  memberships: record.memberships,
  lastActiveAt: record.lastActiveAt ? record.lastActiveAt.toISOString() : null,
});

/** `null` si la cuenta ve todos los negocios; si no, los ids a los que está limitada. */
const visibleTenantIds = (scopes: readonly Scope[]): string[] | null =>
  scopes.some((scope) => scope.kind === 'global') ? null : scopes.flatMap((scope) => (scope.kind === 'tenant' ? [scope.tenantId] : []));

export const listUsers = async (
  deps: CpUserDeps,
  actor: CpRequestContext,
  query: Omit<UserListQuery, 'tenantIds'>,
): Promise<CpUserPageView> => {
  const page = await deps.users.list({ ...query, tenantIds: visibleTenantIds(actor.principal.scopes) });
  return { items: page.items.map(toUserView), page: query.page, pageSize: query.pageSize, total: page.total };
};

/**
 * Cambia el rol de una persona en un negocio (permiso `user:role_change` con el alcance del negocio; otorgar `owner` o
 * `admin` exige además `user:role_grant_admin`). 404 si no pertenece al negocio; 409 si es el último owner; motivo
 * obligatorio; un registro de Audit Log con el motivo (sin datos personales). Si el Audit Log falla, se restaura el rol.
 */
export const changeUserRole = async (
  deps: CpUserDeps,
  actor: CpRequestContext,
  userId: string,
  input: { tenantId: string; role: TenantRole },
  rawReason: string,
  origin: RequestOrigin,
): Promise<CpUserView> => {
  const target: Scope = { kind: 'tenant', tenantId: input.tenantId };
  if (!canAssignTenantRole(actor.principal, input.role, target).allowed) throw forbidden();
  const reason = cleanReason(rawReason);
  const current = await deps.users.membershipRole(userId, input.tenantId);
  if (current === null) throw notFound();
  if (current === 'owner' && input.role !== 'owner' && (await deps.users.countOwners(input.tenantId)) <= 1) throw lastOwner();
  if (current !== input.role && !(await deps.users.setRole(userId, input.tenantId, input.role))) throw notFound();
  if (current !== input.role) {
    try {
      await recordAudit(deps, {
        actor: { accountId: actor.account.id, role: actor.account.role },
        action: 'user.role_change',
        resource: { type: 'user', id: userId, tenantId: input.tenantId },
        origin,
        impersonationId: null,
        reason,
        summary: `Rol en el negocio ${current} → ${input.role}.`,
      });
    } catch (error) {
      await deps.users.setRole(userId, input.tenantId, current);
      throw error;
    }
  }
  const record = await deps.users.get(userId, visibleTenantIds(actor.principal.scopes));
  if (record === null) throw notFound();
  return toUserView(record);
};

/**
 * Restablece el acceso (permiso `user:reset_access`): cierra todas las sesiones de la persona y deja marcada la solicitud;
 * la persona define su contraseña con el flujo de recuperación del panel. El administrador nunca ve ni fija contraseñas.
 * Con alcance por negocios, solo personas con pertenencia en alguno de ellos.
 */
export const resetUserAccess = async (
  deps: CpUserDeps,
  actor: CpRequestContext,
  userId: string,
  rawReason: string,
  origin: RequestOrigin,
): Promise<void> => {
  requireScope(actor, 'user:reset_access', { kind: 'global' });
  const reason = cleanReason(rawReason);
  const record = await deps.users.get(userId, visibleTenantIds(actor.principal.scopes));
  if (record === null) throw notFound();
  const now = deps.clock.now();
  await deps.users.revokeSessions(userId, now);
  await deps.users.markAccessReset(userId, now);
  await recordAudit(deps, {
    actor: { accountId: actor.account.id, role: actor.account.role },
    action: 'user.reset_access',
    resource: { type: 'user', id: userId, tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: 'Sesiones cerradas y restablecimiento de acceso solicitado.',
  });
};
