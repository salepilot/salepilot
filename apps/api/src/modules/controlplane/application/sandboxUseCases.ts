import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { validationFailed } from '../../../shared/errors.js';
import type { Clock } from '../../auth/application/ports.js';
import { findFlag } from '../domain/flags.js';
import { DEFAULT_SCENARIOS, FORCED_STATUSES, SANDBOX_POLICY, type SandboxEnvironment, type SandboxScenarios } from '../domain/sandbox.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import type { AuditStore, CpHealthChecks, CpSandboxStore, CpSandboxSubscriptionPort, CpSandboxTenantStore } from './ports.js';
import type { RequestOrigin } from './tenantUseCases.js';

export interface CpSandboxDeps {
  sandbox: CpSandboxStore;
  sandboxTenants: CpSandboxTenantStore;
  sandboxSubscriptions: CpSandboxSubscriptionPort;
  healthChecks: CpHealthChecks;
  environment: SandboxEnvironment;
  audit: AuditStore;
  clock: Clock;
}

export type CpSandboxHealthView = JsonResponse<'cpSandboxHealth', 200>;

const RANK = { ok: 0, degraded: 1, down: 2 } as const;

export const sandboxHealth = async (deps: CpSandboxDeps): Promise<CpSandboxHealthView> => {
  const checks = await deps.healthChecks.run();
  const worst = checks.reduce<keyof typeof RANK>((acc, check) => (RANK[check.status] > RANK[acc] ? check.status : acc), 'ok');
  return { status: worst, environment: deps.environment, checks };
};

export const getScenarios = async (deps: CpSandboxDeps, actor: CpRequestContext): Promise<SandboxScenarios> =>
  (await deps.sandbox.get(actor.account.id)) ?? DEFAULT_SCENARIOS;

/**
 * Guarda los escenarios de prueba de la cuenta. Solo se guardan: ningún escenario toca datos de producción (el contrato los
 * limita al negocio sandbox etiquetado). Las banderas deben estar en el catálogo cerrado.
 */
export const setScenarios = async (
  deps: CpSandboxDeps,
  actor: CpRequestContext,
  input: SandboxScenarios,
  origin: RequestOrigin,
): Promise<SandboxScenarios> => {
  if (!Number.isInteger(input.latencyMs) || input.latencyMs < 0 || input.latencyMs > SANDBOX_POLICY.maxLatencyMs) {
    throw validationFailed([{ field: 'latencyMs', error: `La latencia debe estar entre 0 y ${SANDBOX_POLICY.maxLatencyMs} ms.` }]);
  }
  if (input.forcedStatus !== null && !FORCED_STATUSES.includes(input.forcedStatus)) {
    throw validationFailed([{ field: 'forcedStatus', error: 'Usa 401, 403 o 429.' }]);
  }
  const unknown = Object.keys(input.flagOverrides).filter((key) => findFlag(key) === undefined);
  if (unknown.length > 0) {
    throw validationFailed(unknown.map((key) => ({ field: `flagOverrides.${key}`, error: 'La bandera no existe en el catálogo.' })));
  }
  const clean: SandboxScenarios = {
    emptyState: input.emptyState,
    forceError: input.forceError,
    forcedStatus: input.forcedStatus,
    latencyMs: input.latencyMs,
    quotaExceeded: input.quotaExceeded,
    flagOverrides: { ...input.flagOverrides },
  };
  await deps.sandbox.put(actor.account.id, clean, deps.clock.now());
  await recordAudit(deps, {
    actor: { accountId: actor.account.id, role: actor.account.role },
    action: 'sandbox.scenarios_set',
    resource: { type: 'sandbox', id: actor.account.id, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Escenarios: vacío ${clean.emptyState ? 'sí' : 'no'}, error forzado ${clean.forceError ? 'sí' : 'no'}, respuesta forzada ${clean.forcedStatus ?? 'ninguna'}, cupo agotado ${clean.quotaExceeded ? 'sí' : 'no'}, latencia ${clean.latencyMs} ms.`,
  });
  return clean;
};
