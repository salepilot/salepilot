import { GLOBAL_SCOPE } from '@salepilot/auth-rbac';
import type { JsonResponse } from '../../../shared/contractTypes.js';
import type { Clock } from '../../../shared/clock.js';
import { notFound, versionConflict } from '../../../shared/errors.js';
import { FLAG_CATALOG, findFlagDefinition, type FlagOverride, type FlagRecord } from '../domain/flags.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { requireScope } from './scope.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';
import type { AuditStore, CpFlagStore } from './ports.js';

export interface CpFlagDeps {
  flags: CpFlagStore;
  audit: AuditStore;
  clock: Clock;
}

export type CpFlagView = JsonResponse<'cpFlagSet', 200>;

const toView = (key: string, description: string, defaultEnabled: boolean, record: FlagRecord | null): CpFlagView => ({
  key,
  description,
  enabled: record?.enabled ?? defaultEnabled,
  overrides: record?.overrides ?? [],
  version: record?.version ?? 0,
  ...(record ? { updatedAt: record.updatedAt.toISOString() } : {}),
});

/** Banderas del catálogo con su valor vigente y excepciones (permiso `flags:read`, alcance global). */
export const listFlags = async (deps: CpFlagDeps, actor: CpRequestContext): Promise<{ items: CpFlagView[] }> => {
  requireScope(actor, 'flags:read', GLOBAL_SCOPE);
  const stored = new Map((await deps.flags.list()).map((record) => [record.key, record]));
  return { items: FLAG_CATALOG.map((flag) => toView(flag.key, flag.description, flag.enabled, stored.get(flag.key) ?? null)) };
};

/** Quita repetidos por (tipo, id): gana la última aparición. */
const dedupe = (overrides: readonly FlagOverride[]): FlagOverride[] => {
  const byScope = new Map<string, FlagOverride>();
  for (const override of overrides) byScope.set(`${override.scope.kind}:${override.scope.id}`, override);
  return [...byScope.values()];
};

const stateLabel = (enabled: boolean): string => (enabled ? 'activa' : 'inactiva');

const describeChange = (before: FlagRecord | null, defaultEnabled: boolean, next: { enabled: boolean; overrides: FlagOverride[] }): string => {
  const was = before?.enabled ?? defaultEnabled;
  const global = was === next.enabled ? `Valor global sin cambios (${stateLabel(next.enabled)})` : `Valor global ${stateLabel(was)} → ${stateLabel(next.enabled)}`;
  return `${global}; excepciones: ${before?.overrides.length ?? 0} → ${next.overrides.length}.`;
};

/**
 * Cambia una bandera (permiso `flags:write`). Reglas: la clave debe estar en el catálogo (404); motivo obligatorio (422);
 * `expectedVersion` debe ser la vigente (409, atómico); un registro de Audit Log con el motivo y lo que cambió. Si el
 * Audit Log no puede escribirse, se restaura el valor anterior y la operación falla.
 */
export const setFlag = async (
  deps: CpFlagDeps,
  actor: CpRequestContext,
  key: string,
  change: { enabled: boolean; overrides: readonly FlagOverride[] },
  rawReason: string,
  expectedVersion: number,
  origin: RequestOrigin,
): Promise<CpFlagView> => {
  requireScope(actor, 'flags:write', GLOBAL_SCOPE);
  const definition = findFlagDefinition(key);
  if (definition === undefined) throw notFound();
  const reason = cleanReason(rawReason);
  const before = await deps.flags.get(key);
  const next = { enabled: change.enabled, overrides: dedupe(change.overrides) };
  const now = deps.clock.now();
  if ((before?.version ?? 0) !== expectedVersion || (await deps.flags.save(key, expectedVersion, next, now)) === 'conflict') {
    throw versionConflict();
  }
  try {
    await recordAudit(deps, {
      actor: { accountId: actor.account.id, role: actor.account.role },
      action: 'flags.set',
      resource: { type: 'flag', id: key, tenantId: null },
      origin,
      impersonationId: null,
      reason,
      summary: describeChange(before, definition.enabled, next),
    });
  } catch (error) {
    await deps.flags.restore(key, expectedVersion + 1, before);
    throw error;
  }
  return toView(key, definition.description, definition.enabled, await deps.flags.get(key));
};
