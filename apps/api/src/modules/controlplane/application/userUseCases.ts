import { canAssignTenantRole } from '@salepilot/auth-rbac';
import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { alreadyMember, forbidden, invitationPending, lastOwner, notFound, validationFailed } from '../../../shared/errors.js';
import type { Clock } from '../../auth/application/ports.js';
import { maskEmail } from '../domain/tenants.js';
import { userStatusOf, type CpUserRecord, type CpUserStatus, type TenantRole } from '../domain/users.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { requireScope } from './guard.js';
import type { AuditStore, CpInviteGateway, CpUserStore } from './ports.js';
import { cleanReason, visibleTenantIds, type RequestOrigin } from './tenantUseCases.js';

export interface CpUserDeps {
  users: CpUserStore;
  invites: CpInviteGateway;
  audit: AuditStore;
  clock: Clock;
}

export type CpUserView = JsonResponse<'cpUsersList', 200>['items'][number];
export type CpUserPageView = JsonResponse<'cpUsersList', 200>;

/** El correo sale enmascarado y no hay contraseñas, tokens ni datos de clientes finales (Ley 1581). */
export const toUserView = (record: CpUserRecord): CpUserView => ({
  id: record.id,
  emailMasked: maskEmail(record.email) ?? '***',
  fullName: record.fullName,
  status: userStatusOf(record.memberships),
  memberships: record.memberships.map((membership) => ({ tenantId: membership.tenantId, tenantName: membership.tenantName, role: membership.role })),
  lastActiveAt: record.lastActiveAt ? record.lastActiveAt.toISOString() : null,
});

const actorOf = (actor: CpRequestContext): { accountId: string; role: typeof actor.account.role } => ({
  accountId: actor.account.id,
  role: actor.account.role,
});

export const listUsers = async (
  deps: CpUserDeps,
  actor: CpRequestContext,
  query: { q: string | null; tenantId: string | null; status: CpUserStatus | null; page: number; pageSize: number },
): Promise<CpUserPageView> => {
  if (query.tenantId !== null) {
    requireScope(actor, 'user:read', { kind: 'tenant', tenantId: query.tenantId });
  }
  const page = await deps.users.list({ ...query, tenantIds: visibleTenantIds(actor.principal.scopes) });
  return { items: page.items.map(toUserView), page: query.page, pageSize: query.pageSize, total: page.total };
};

/**
 * Ficha de una persona. Una cuenta limitada a negocios solo ve las pertenencias de su alcance; si ninguna lo está, 403.
 * 404 si la persona no existe.
 */
export const getUser = async (deps: CpUserDeps, actor: CpRequestContext, userId: string): Promise<CpUserView> => {
  const record = await deps.users.get(userId);
  if (record === null) {
    throw notFound();
  }
  const visible = visibleTenantIds(actor.principal.scopes);
  if (visible === null) {
    return toUserView(record);
  }
  const memberships = record.memberships.filter((membership) => visible.includes(membership.tenantId));
  if (memberships.length === 0) {
    throw forbidden();
  }
  return toUserView({ ...record, memberships });
};

/**
 * Cambia el rol de una persona en un negocio. Otorgar o quitar `owner`/`admin` exige además `user:role_grant_admin`
 * (solo SUPER_ADMIN): así soporte no escala privilegios. No se deja un negocio sin propietario. Un registro de Audit Log.
 */
export const changeUserRole = async (
  deps: CpUserDeps,
  actor: CpRequestContext,
  userId: string,
  input: { tenantId: string; role: TenantRole; reason: string },
  origin: RequestOrigin,
): Promise<CpUserView> => {
  const target = { kind: 'tenant', tenantId: input.tenantId } as const;
  requireScope(actor, 'user:role_change', target);
  const reason = cleanReason(input.reason);
  const user = await deps.users.get(userId);
  const current = user?.memberships.find((membership) => membership.tenantId === input.tenantId);
  if (user === null || current === undefined) {
    throw notFound();
  }
  // Pasar a un rol privilegiado y salir de uno también exigen el permiso de otorgar administradores.
  if (!canAssignTenantRole(actor.principal, input.role, target).allowed || !canAssignTenantRole(actor.principal, current.role, target).allowed) {
    throw forbidden();
  }
  if (current.role === input.role) {
    throw validationFailed([{ field: 'role', error: 'La persona ya tiene ese rol en el negocio.' }]);
  }
  if (current.role === 'owner' && (await deps.users.countActiveOwners(input.tenantId)) <= 1) {
    throw lastOwner();
  }
  if ((await deps.users.setRole(userId, input.tenantId, input.role)) === 'not_found') {
    throw notFound();
  }
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'user.role_change',
    resource: { type: 'user', id: userId, tenantId: input.tenantId },
    origin,
    impersonationId: null,
    reason,
    summary: `Rol en el negocio: ${current.role} → ${input.role}.`,
  });
  const fresh = await deps.users.get(userId);
  if (fresh === null) {
    throw notFound();
  }
  return toUserView(fresh);
};

/** Invita a una persona a un negocio. Nunca se invita como `owner` (el propietario nace con el alta). El correo no va al Audit Log. */
export const inviteUser = async (
  deps: CpUserDeps,
  actor: CpRequestContext,
  input: { tenantId: string; email: string; role: TenantRole },
  origin: RequestOrigin,
): Promise<{ invitationId: string }> => {
  requireScope(actor, 'user:invite', { kind: 'tenant', tenantId: input.tenantId });
  if (input.role === 'owner') {
    throw validationFailed([{ field: 'role', error: 'El propietario se crea con el alta del negocio; invita como administrador, agente o lector.' }]);
  }
  const email = input.email.trim().toLowerCase();
  const result = await deps.invites.invite({
    tenantId: input.tenantId,
    email,
    role: input.role,
    inviterLabel: 'Soporte de SalePilot',
  });
  if (result.outcome !== 'sent') {
    throw result.outcome === 'tenant_not_found' ? notFound() : result.outcome === 'already_member' ? alreadyMember() : invitationPending();
  }
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'user.invite',
    resource: { type: 'invitation', id: result.invitationId, tenantId: input.tenantId },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Invitación enviada con el rol ${input.role}.`,
  });
  return { invitationId: result.invitationId };
};

/**
 * Restablece el acceso: cierra todas las sesiones de la persona. No crea ni muestra ninguna contraseña; para volver a entrar
 * usa el código por correo (su método de acceso). Si la cuenta está limitada a negocios, todos los de la persona deben estar
 * en su alcance (la acción cierra sesiones en todos).
 */
export const resetUserAccess = async (
  deps: CpUserDeps,
  actor: CpRequestContext,
  userId: string,
  rawReason: string,
  origin: RequestOrigin,
): Promise<void> => {
  const reason = cleanReason(rawReason);
  const user = await deps.users.get(userId);
  if (user === null) {
    throw notFound();
  }
  for (const membership of user.memberships) {
    requireScope(actor, 'user:reset_access', { kind: 'tenant', tenantId: membership.tenantId });
  }
  if (user.memberships.length === 0) {
    requireScope(actor, 'user:reset_access', { kind: 'global' });
  }
  await deps.users.revokeSessions(userId, deps.clock.now());
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'user.reset_access',
    resource: { type: 'user', id: userId, tenantId: user.memberships.length === 1 ? (user.memberships[0]?.tenantId ?? null) : null },
    origin,
    impersonationId: null,
    reason,
    summary: `Sesiones cerradas en ${user.memberships.length} negocio(s); entra de nuevo con un código por correo.`,
  });
};
