import { NON_GRANTABLE_PERMISSIONS, type CpPermission, type CpRole } from '@salepilot/auth-rbac';
import { AppError, forbidden, notFound, validationFailed } from '../../../shared/errors.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import type { CpAccountView, CpAuthDeps, RequestOrigin } from './authUseCases.js';
import { toAccountView } from './authUseCases.js';
import type { CpImpersonationStore } from './ports.js';

export const listAccounts = async (deps: CpAuthDeps): Promise<CpAccountView[]> =>
  (await deps.accounts.list()).map(toAccountView);

/**
 * Cambia el rol de una cuenta del Control Plane (permiso `cprole:manage`, que solo tiene SUPER_ADMIN).
 * Reglas: nadie cambia su propio rol; no se concede un permiso no concedible; no se quita el último SUPER_ADMIN activo.
 * Al cambiar el rol se cierran las sesiones de la cuenta, para que no siga con permisos de antes.
 */
export const setAccountRole = async (
  deps: CpAuthDeps & { impersonations: CpImpersonationStore },
  actor: CpRequestContext,
  targetId: string,
  input: { role: CpRole; extraPermissions: readonly CpPermission[] },
  origin: RequestOrigin,
): Promise<CpAccountView> => {
  if (targetId === actor.account.id) {
    throw forbidden();
  }
  const target = await deps.accounts.findById(targetId);
  if (target === null) {
    throw notFound();
  }
  const blocked = input.extraPermissions.filter((permission) => NON_GRANTABLE_PERMISSIONS.includes(permission));
  if (blocked.length > 0) {
    throw validationFailed([
      { field: 'extraPermissions', error: `No se pueden conceder de forma individual: ${blocked.join(', ')}.` },
    ]);
  }
  if (target.role === 'SUPER_ADMIN' && input.role !== 'SUPER_ADMIN' && (await deps.accounts.countActiveSuperAdmins()) <= 1) {
    throw new AppError(409, 'last_super_admin', 'Debe quedar al menos un superadministrador activo.');
  }
  const updated = await deps.accounts.setRole(targetId, input.role, [...new Set(input.extraPermissions)]);
  if (updated === null) {
    throw notFound();
  }
  const now = deps.clock.now();
  await deps.sessions.revokeAllForAccount(targetId, now);
  // Cambiar el rol también cierra las suplantaciones abiertas: el token del panel no sobrevive a los permisos con que se abrió.
  await deps.impersonations.endAllForActor(targetId, now);
  await recordAudit(deps, {
    actor: { accountId: actor.account.id, role: actor.account.role },
    action: 'cp_account.role_set',
    resource: { type: 'cp_account', id: targetId, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Rol de la cuenta: ${target.role} → ${updated.role}; permisos extra: ${updated.extraPermissions.length}.`,
  });
  return toAccountView(updated);
};
