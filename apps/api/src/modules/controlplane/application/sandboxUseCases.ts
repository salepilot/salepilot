import { GLOBAL_SCOPE } from '@salepilot/auth-rbac';
import type { JsonResponse } from '../../../shared/contractTypes.js';
import type { Clock } from '../../../shared/clock.js';
import { validationFailed } from '../../../shared/errors.js';
import { findFlagDefinition } from '../domain/flags.js';
import type { CpHealth } from '../domain/metrics.js';
import { DEFAULT_SANDBOX_SCENARIOS, SANDBOX_POLICY, type SandboxScenarios } from '../domain/sandbox.js';
import type { CpRequestContext } from '../domain/types.js';
import { requireScope } from './scope.js';
import type { CpHealthProbe, CpSandboxStore } from './ports.js';

export interface CpSandboxDeps {
  sandbox: CpSandboxStore;
  health: CpHealthProbe;
  clock: Clock;
  /** Entorno en el que corre el servidor; sale de la configuración, nunca de la petición. */
  environment: 'production' | 'staging' | 'sandbox';
}

export type CpSandboxHealthView = JsonResponse<'cpSandboxHealth', 200>;

const worst = (statuses: readonly CpHealth[]): CpHealth => (statuses.includes('down') ? 'down' : statuses.includes('degraded') ? 'degraded' : 'ok');

/** Salud de los componentes (permiso `sandbox:use`). Solo estado y latencia; ningún dato de negocio ni secreto. */
export const sandboxHealth = async (deps: CpSandboxDeps, actor: CpRequestContext): Promise<CpSandboxHealthView> => {
  requireScope(actor, 'sandbox:use', GLOBAL_SCOPE);
  const started = deps.clock.now().getTime();
  const database = await deps.health.check().catch((): CpHealth => 'down');
  const latencyMs = Math.max(0, deps.clock.now().getTime() - started);
  const checks: CpSandboxHealthView['checks'] = [
    { name: 'api', status: 'ok', latencyMs: 0 },
    { name: 'database', status: database, latencyMs },
  ];
  return { status: worst(checks.map((check) => check.status)), environment: deps.environment, checks };
};

/** Escenarios de la cuenta; sin guardar, los de fábrica. */
export const getScenarios = async (deps: CpSandboxDeps, actor: CpRequestContext): Promise<SandboxScenarios> => {
  requireScope(actor, 'sandbox:use', GLOBAL_SCOPE);
  return (await deps.sandbox.get(actor.account.id)) ?? DEFAULT_SANDBOX_SCENARIOS;
};

/**
 * Guarda los escenarios de la cuenta. Solo afectan a este sandbox: no tocan datos ni flags de producción. Las claves de
 * `flagOverrides` deben existir en el catálogo de banderas (422 con el campo).
 */
export const setScenarios = async (deps: CpSandboxDeps, actor: CpRequestContext, scenarios: SandboxScenarios): Promise<SandboxScenarios> => {
  requireScope(actor, 'sandbox:use', GLOBAL_SCOPE);
  const keys = Object.keys(scenarios.flagOverrides);
  const problems = keys
    .filter((key) => findFlagDefinition(key) === undefined)
    .map((key) => ({ field: `flagOverrides.${key}`, error: 'Esa bandera no existe en el catálogo.' }));
  if (keys.length > SANDBOX_POLICY.maxFlagOverrides) problems.push({ field: 'flagOverrides', error: `Máximo ${SANDBOX_POLICY.maxFlagOverrides} banderas.` });
  if (problems.length > 0) throw validationFailed(problems);
  await deps.sandbox.set(actor.account.id, scenarios, deps.clock.now());
  return scenarios;
};
