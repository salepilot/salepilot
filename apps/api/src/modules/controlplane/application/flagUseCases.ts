import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { notFound, validationFailed, versionConflict } from '../../../shared/errors.js';
import type { Clock } from '../../auth/application/ports.js';
import { FLAG_CATALOG, FLAG_POLICY, findFlag, type FlagOverride, type FlagRecord } from '../domain/flags.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { assertVersion } from './concurrency.js';
import { requireScope } from './guard.js';
import type { AuditStore, CpFlagStore, CpUserStore } from './ports.js';
import type { RequestOrigin } from './tenantUseCases.js';

export interface CpFlagDeps {
  flags: CpFlagStore;
  /** Solo para comprobar que el negocio de una excepción existe. */
  users: Pick<CpUserStore, 'tenantInfo'>;
  audit: AuditStore;
  clock: Clock;
}

export type CpFlagView = JsonResponse<'cpFlagSet', 200>;

const TENANT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Una bandera sin cambios toma su valor del catálogo y la versión 1. */
const toView = (key: string, stored: FlagRecord | null): CpFlagView => {
  const definition = findFlag(key);
  return {
    key,
    description: definition?.description ?? '',
    enabled: stored ? stored.enabled : (definition?.defaultEnabled ?? false),
    overrides: stored ? stored.overrides : [],
    version: stored ? stored.version : 1,
    ...(stored?.updatedAt ? { updatedAt: stored.updatedAt.toISOString() } : {}),
  };
};

export const listFlags = async (deps: CpFlagDeps): Promise<CpFlagView[]> => {
  const stored = new Map((await deps.flags.list()).map((record) => [record.key, record]));
  return FLAG_CATALOG.map((flag) => toView(flag.key, stored.get(flag.key) ?? null));
};

const validateOverrides = async (deps: CpFlagDeps, overrides: readonly FlagOverride[]): Promise<void> => {
  if (overrides.length > FLAG_POLICY.maxOverrides) {
    throw validationFailed([{ field: 'overrides', error: `Máximo ${FLAG_POLICY.maxOverrides} excepciones por bandera.` }]);
  }
  const seen = new Set<string>();
  for (const [index, override] of overrides.entries()) {
    const field = `overrides.${index}.scope.id`;
    const identity = `${override.scope.kind}:${override.scope.id}`;
    if (seen.has(identity)) {
      throw validationFailed([{ field, error: 'Esa excepción está repetida.' }]);
    }
    seen.add(identity);
    if (override.scope.kind === 'segment') {
      if (!FLAG_POLICY.segments.some((segment) => segment === override.scope.id)) {
        throw validationFailed([{ field, error: `Segmento desconocido. Los válidos son: ${FLAG_POLICY.segments.join(', ')}.` }]);
      }
    } else if (!TENANT_ID_PATTERN.test(override.scope.id) || (await deps.users.tenantInfo(override.scope.id)) === null) {
      throw validationFailed([{ field, error: 'El negocio no existe.' }]);
    }
  }
};

/**
 * Cambia una bandera (permiso `flags:write`, solo SUPER_ADMIN y alcance global). La clave debe estar en el catálogo cerrado
 * (404 si no). `If-Match` evita pisar un cambio ajeno (409 `version_conflict`); el guardado vuelve a comprobar la versión de
 * forma atómica. Un registro de Audit Log por cambio.
 */
export const setFlag = async (
  deps: CpFlagDeps,
  actor: CpRequestContext,
  key: string,
  expectedVersion: number,
  input: { enabled: boolean; overrides: readonly FlagOverride[] },
  origin: RequestOrigin,
): Promise<CpFlagView> => {
  requireScope(actor, 'flags:write', { kind: 'global' });
  if (findFlag(key) === undefined) {
    throw notFound();
  }
  await validateOverrides(deps, input.overrides);
  const stored = await deps.flags.get(key);
  assertVersion(stored ? stored.version : 1, expectedVersion);
  const outcome = await deps.flags.save({ key, enabled: input.enabled, overrides: [...input.overrides] }, expectedVersion, deps.clock.now());
  if (outcome === 'conflict') {
    throw versionConflict();
  }
  await recordAudit(deps, {
    actor: { accountId: actor.account.id, role: actor.account.role },
    action: 'flag.set',
    resource: { type: 'flag', id: key, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Bandera ${input.enabled ? 'encendida' : 'apagada'} de forma global; excepciones: ${input.overrides.length}.`,
  });
  return toView(key, await deps.flags.get(key));
};
