import { validationFailed, versionConflict } from '../shared/errors.js';
import type { CpPlanCatalogPort, CpPlanCatalogView } from '../modules/controlplane/application/ports.js';
import { CatalogValidationError, CatalogVersionConflict, type CatalogService, type CatalogState } from '../modules/plans/application/catalogService.js';
import { PLAN_IDS, priceCopYear, regularPriceCopYear } from '../modules/plans/domain/catalog.js';

const ROLES = ['SUPER_ADMIN', 'OPS_ADMIN', 'SUPPORT_ADMIN', 'UI_QA_ADMIN', 'DEVELOPER', 'DESIGN_ADMIN'] as const;

const roleOf = (value: string | null): (typeof ROLES)[number] | null => ROLES.find((role) => role === value) ?? null;

const toView = (state: CatalogState): CpPlanCatalogView => ({
  items: PLAN_IDS.map((id) => {
    const plan = state.catalog.plans[id];
    return {
      id,
      name: plan.name,
      costCopMonth: plan.costCopMonth,
      launchPriceCopMonth: plan.launchPriceCopMonth,
      regularPriceCopMonth: plan.regularPriceCopMonth,
      priceCopYear: priceCopYear(plan, state.catalog.commercial),
      regularPriceCopYear: regularPriceCopYear(plan, state.catalog.commercial),
      limits: { ...plan.limits },
      features: { ...plan.features },
    };
  }),
  commercial: { ...state.catalog.commercial },
  version: state.version,
  updatedAt: state.updatedAt ? state.updatedAt.toISOString() : null,
  updatedByRole: roleOf(state.updatedByRole),
});

/** Adaptador: el Control Plane llega al catálogo de planes solo por este puerto (módulos sin importarse entre sí). */
export const createPlanCatalogAdmin = (catalog: CatalogService): CpPlanCatalogPort => ({
  view: async () => toView(await catalog.state()),

  update: async (planId, change, expectedVersion, actor) => {
    try {
      const result = await catalog.update(planId, change, expectedVersion, actor);
      return {
        view: toView(result.after),
        summary: result.summary,
        undo: () => catalog.revert(result.before, result.after.version, actor),
      };
    } catch (error) {
      if (error instanceof CatalogVersionConflict) {
        throw versionConflict();
      }
      if (error instanceof CatalogValidationError) {
        throw validationFailed(error.issues.map((issue) => ({ field: issue.field, error: issue.error })));
      }
      throw error;
    }
  },
});
