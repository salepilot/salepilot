import type { Db } from 'mongodb';
import type { ScenarioGate } from '../../../http/contract/routeKit.js';
import { AppError, forbidden, planLimitReached, rateLimited, unauthenticated } from '../../../shared/errors.js';
import type { CpSandboxStore } from '../application/ports.js';

/** Cuánto se reutiliza la etiqueta «negocio de pruebas» de un negocio. PROPUESTA ajustable. */
const LABEL_CACHE_MS = 30_000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export interface SandboxGate extends ScenarioGate {
  /** Excepciones de banderas del escenario vigente para el negocio de pruebas; `undefined` en cualquier otro negocio. */
  flagOverridesOf(tenantId: string): Readonly<Record<string, boolean>> | undefined;
}

/**
 * Aplica los escenarios del sandbox. Solo rige si se cumplen las tres condiciones: la llamada es de una suplantación (un
 * token con `imp`), el negocio está etiquetado como de pruebas (`sandbox: true` en su documento) y la cuenta que actúa guardó
 * escenarios. Nunca toca un negocio real ni a quien no suplanta. Aplica latencia, error forzado, cupo agotado (402 en
 * escrituras) y excepciones de banderas; «estado vacío» es solo de la interfaz y no cambia respuestas del servidor.
 */
export const createSandboxGate = (db: Db, store: CpSandboxStore): SandboxGate => {
  const labels = new Map<string, { at: number; sandbox: boolean }>();
  const overrides = new Map<string, Readonly<Record<string, boolean>>>();

  const isSandbox = async (tenantId: string): Promise<boolean> => {
    const cached = labels.get(tenantId);
    if (cached && Date.now() - cached.at < LABEL_CACHE_MS) return cached.sandbox;
    const doc = await db.collection<{ _id: string; sandbox?: boolean }>('tenants').findOne({ _id: tenantId }, { projection: { sandbox: 1 } });
    const sandbox = doc?.sandbox === true;
    labels.set(tenantId, { at: Date.now(), sandbox });
    return sandbox;
  };

  return {
    flagOverridesOf: (tenantId) => overrides.get(tenantId),
    apply: async ({ tenantId, actorId, write }) => {
      if (!(await isSandbox(tenantId))) return;
      const scenarios = await store.get(actorId);
      if (scenarios === null) {
        overrides.delete(tenantId);
        return;
      }
      overrides.set(tenantId, scenarios.flagOverrides);
      if (scenarios.latencyMs > 0) await sleep(scenarios.latencyMs);
      if (scenarios.forcedStatus === 401) throw unauthenticated();
      if (scenarios.forcedStatus === 403) throw forbidden();
      if (scenarios.forcedStatus === 429) throw rateLimited(30);
      if (scenarios.forceError) throw new AppError(503, 'sandbox_forced_error', 'Error simulado por un escenario de pruebas.');
      if (scenarios.quotaExceeded && write) throw planLimitReached({ metric: 'messages_month', currentUsage: 1, planLimit: 1 });
    },
  };
};
