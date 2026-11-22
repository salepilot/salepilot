import { GLOBAL_SCOPE } from '@salepilot/auth-rbac';
import type { Clock } from '../../../shared/clock.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { requireScope } from './scope.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';
import type { AuditStore, CpPlanCatalogPort, CpPlanCatalogView, CpPlanChange, CpPlanId } from './ports.js';

export interface CpPlanDeps {
  plans: CpPlanCatalogPort;
  audit: AuditStore;
  clock: Clock;
}

/** Catálogo vigente (permiso `plans:read`, alcance global). */
export const listPlans = async (deps: CpPlanDeps, actor: CpRequestContext): Promise<CpPlanCatalogView> => {
  requireScope(actor, 'plans:read', GLOBAL_SCOPE);
  return deps.plans.view();
};

/**
 * Cambia un plan (permiso `plans:write`, solo SUPER_ADMIN). Reglas: motivo obligatorio; 409 si la versión editada ya no
 * es la vigente; 422 si un valor sale de rango; un registro de Audit Log con el motivo y lo que cambió (solo valores del
 * catálogo). Si el Audit Log no puede escribirse, se restaura el catálogo anterior y la operación falla.
 */
export const updatePlan = async (
  deps: CpPlanDeps,
  actor: CpRequestContext,
  planId: CpPlanId,
  change: CpPlanChange,
  rawReason: string,
  expectedVersion: number,
  origin: RequestOrigin,
): Promise<CpPlanCatalogView> => {
  requireScope(actor, 'plans:write', GLOBAL_SCOPE);
  const reason = cleanReason(rawReason);
  const result = await deps.plans.update(planId, change, expectedVersion, { role: actor.account.role });
  try {
    await recordAudit(deps, {
      actor: { accountId: actor.account.id, role: actor.account.role },
      action: 'plans.update',
      resource: { type: 'plan', id: planId, tenantId: null },
      origin,
      impersonationId: null,
      reason,
      summary: result.summary,
    });
  } catch (error) {
    await result.undo();
    throw error;
  }
  return result.view;
};
