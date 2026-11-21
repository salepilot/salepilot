import { authorize, type CpPermission, type Scope } from '@salepilot/auth-rbac';
import { forbidden } from '../../../shared/errors.js';
import type { CpRequestContext } from '../domain/types.js';

/** RBAC + ABAC sobre un recurso con alcance (por ejemplo un negocio): 403 si el permiso o el alcance no alcanzan. */
export const requireScope = (context: CpRequestContext, permission: CpPermission, target: Scope): void => {
  if (!authorize(context.principal, permission, target).allowed) {
    throw forbidden();
  }
};
