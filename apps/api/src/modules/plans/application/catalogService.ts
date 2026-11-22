import {
  buildCatalog,
  catalogIssues,
  defaultCatalogConfig,
  type CatalogConfig,
  type CatalogIssue,
  type Features,
  type Limits,
  type PlanCatalog,
  type PlanId,
  type CommercialSettings,
} from '../domain/catalog.js';
import { describeCatalogChange } from '../domain/catalogChange.js';
import type { CatalogStore, Clock } from './ports.js';

/** Lo que el catálogo resuelve en un momento: configuración editable, catálogo derivado y metadatos de versión. */
export interface CatalogState {
  config: CatalogConfig;
  catalog: PlanCatalog;
  version: number;
  updatedAt: Date | null;
  updatedByRole: string | null;
}

export interface CatalogUpdateInput {
  costCopMonth: number;
  limits: Limits;
  features: Features;
  commercial?: CommercialSettings;
}

/** Fallo de validación del catálogo (el borde HTTP lo traduce a 422 con sus campos). */
export class CatalogValidationError extends Error {
  constructor(readonly issues: readonly CatalogIssue[]) {
    super('El catálogo de planes no es válido.');
  }
}

/** La versión editada ya no es la vigente (el borde HTTP lo traduce a 409 `version_conflict`). */
export class CatalogVersionConflict extends Error {
  constructor() {
    super('La versión del catálogo cambió.');
  }
}

export interface CatalogService {
  /** Catálogo resuelto para guardas, suscripciones y el contrato público de planes. */
  current(): Promise<PlanCatalog>;
  /** Estado completo (configuración, versión y autoría) para el Control Plane; siempre lee del almacén. */
  state(): Promise<CatalogState>;
  /** Cambia un plan (y, si llega, los parámetros comerciales). Devuelve el estado nuevo y un resumen del cambio. */
  update(
    planId: PlanId,
    input: CatalogUpdateInput,
    expectedVersion: number,
    actor: { role: string },
  ): Promise<{ before: CatalogState; after: CatalogState; summary: string }>;
  /** Deshace el último cambio propio (si el Audit Log no pudo escribirse). */
  revert(previous: CatalogState, currentVersion: number, actor: { role: string }): Promise<void>;
}

export interface CatalogServiceDeps {
  store: CatalogStore;
  clock: Clock;
  /** Tiempo que `current()` reutiliza la lectura. 0 = siempre lee. Un cambio local invalida la caché. */
  cacheTtlMs: number;
}

const toState = (stored: Awaited<ReturnType<CatalogStore['load']>>): CatalogState => {
  const config = stored ? stored.config : defaultCatalogConfig();
  return {
    config,
    catalog: buildCatalog(config),
    version: stored ? stored.version : 0,
    updatedAt: stored ? stored.updatedAt : null,
    updatedByRole: stored ? stored.updatedByRole : null,
  };
};

export const createCatalogService = (deps: CatalogServiceDeps): CatalogService => {
  let cached: { state: CatalogState; at: number } | null = null;

  const read = async (): Promise<CatalogState> => {
    const state = toState(await deps.store.load());
    cached = { state, at: deps.clock.now().getTime() };
    return state;
  };

  return {
    current: async () => {
      if (cached && deps.clock.now().getTime() - cached.at < deps.cacheTtlMs) {
        return cached.state.catalog;
      }
      return (await read()).catalog;
    },

    state: read,

    update: async (planId, input, expectedVersion, actor) => {
      const before = await read();
      if (before.version !== expectedVersion) {
        throw new CatalogVersionConflict();
      }
      const next: CatalogConfig = {
        commercial: { ...(input.commercial ?? before.config.commercial) },
        plans: {
          ...before.config.plans,
          [planId]: { costCopMonth: input.costCopMonth, limits: { ...input.limits }, features: { ...input.features } },
        },
      };
      const issues = catalogIssues(next);
      if (issues.length > 0) {
        throw new CatalogValidationError(issues);
      }
      const saved = await deps.store.save(next, { updatedAt: deps.clock.now(), updatedByRole: actor.role }, expectedVersion);
      cached = null;
      if (saved === null) {
        throw new CatalogVersionConflict();
      }
      const after = toState(saved);
      cached = { state: after, at: deps.clock.now().getTime() };
      return { before, after, summary: describeCatalogChange(planId, before.config, after.config) };
    },

    revert: async (previous, currentVersion, actor) => {
      await deps.store.save(previous.config, { updatedAt: deps.clock.now(), updatedByRole: actor.role }, currentVersion);
      cached = null;
    },
  };
};
