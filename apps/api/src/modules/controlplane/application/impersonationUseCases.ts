import { IMPERSONATION_LIMITS, type ImpersonationMode } from '@salepilot/auth-rbac';
import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { forbidden, notFound, validationFailed } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import type { Clock } from '../../auth/application/ports.js';
import { isImpersonationLive, type ImpersonationRecord } from '../domain/impersonation.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { requireScope } from './guard.js';
import type { AuditStore, CpImpersonationStore, CpPanelTokens, CpUserStore } from './ports.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';

export interface CpImpersonationDeps {
  impersonations: CpImpersonationStore;
  panelTokens: CpPanelTokens;
  users: CpUserStore;
  audit: AuditStore;
  clock: Clock;
}

export type CpImpersonationView = JsonResponse<'cpImpersonationCurrent', 200>;

const toView = (record: ImpersonationRecord): CpImpersonationView => ({
  id: record.id,
  userId: record.userId,
  tenantId: record.tenantId,
  actor: record.actor,
  reason: record.reason,
  mode: record.mode,
  startedAt: record.startedAt.toISOString(),
  expiresAt: record.expiresAt.toISOString(),
});

/**
 * Inicia una suplantación (permiso `impersonation:start` sobre el negocio). Reglas (ciberseguridad): motivo obligatorio;
 * solo lectura por defecto y `read_write` solo SUPER_ADMIN; la persona debe pertenecer al negocio y su pertenencia estar
 * activa; máximo 15 minutos; una sola abierta por cuenta (una nueva cierra la anterior); nunca una cuenta del Control Plane
 * (son otra identidad y otra tabla). El estado vive en el servidor: terminarla o vencer la deja sin efecto de inmediato.
 * No devuelve el token: lo emite `issueImpersonationToken`, así el resultado guardado por idempotencia no contiene secretos.
 */
export const startImpersonation = async (
  deps: CpImpersonationDeps,
  actor: CpRequestContext,
  input: { userId: string; tenantId: string; reason: string; mode: ImpersonationMode },
  origin: RequestOrigin,
): Promise<ImpersonationRecord> => {
  requireScope(actor, 'impersonation:start', { kind: 'tenant', tenantId: input.tenantId });
  const reason = cleanReason(input.reason);
  if (input.mode === 'read_write' && actor.account.role !== 'SUPER_ADMIN') {
    throw forbidden();
  }
  const user = await deps.users.get(input.userId);
  const membership = user?.memberships.find((candidate) => candidate.tenantId === input.tenantId);
  if (user === null || membership === undefined || membership.disabled) {
    throw notFound();
  }
  const tenant = await deps.users.tenantInfo(input.tenantId);
  if (tenant === null) {
    throw notFound();
  }
  if (tenant.suspended) {
    throw validationFailed([{ field: 'tenantId', error: 'El negocio está suspendido: reactívalo antes de suplantar a una de sus personas.' }]);
  }
  const now = deps.clock.now();
  await deps.impersonations.endAllForActor(actor.account.id, now);
  const record: ImpersonationRecord = {
    id: newId('imp'),
    actor: { accountId: actor.account.id, role: actor.account.role },
    userId: input.userId,
    tenantId: input.tenantId,
    reason,
    mode: input.mode,
    startedAt: now,
    expiresAt: new Date(now.getTime() + IMPERSONATION_LIMITS.maxDurationSeconds * 1000),
    endedAt: null,
  };
  await deps.impersonations.insert(record);
  try {
    await recordAudit(deps, {
      actor: record.actor,
      action: 'impersonation.start',
      resource: { type: 'user', id: input.userId, tenantId: input.tenantId },
      origin,
      impersonationId: record.id,
      reason,
      summary: `Suplantación en modo ${record.mode === 'read_only' ? 'solo lectura' : 'lectura y escritura'} por ${IMPERSONATION_LIMITS.maxDurationSeconds / 60} minutos como máximo.`,
    });
  } catch (error) {
    await deps.impersonations.end(record.id, deps.clock.now());
    throw error;
  }
  return record;
};

/** Emite el token del panel de la persona suplantada para una suplantación vigente de esta cuenta (claim `act`). */
export const issueImpersonationToken = async (
  deps: CpImpersonationDeps,
  actor: CpRequestContext,
  impersonationId: string,
): Promise<JsonResponse<'cpImpersonationStart', 201>> => {
  const now = deps.clock.now();
  const record = await deps.impersonations.find(impersonationId);
  if (record === null || record.actor.accountId !== actor.account.id || !isImpersonationLive(record, now)) {
    throw notFound();
  }
  const user = await deps.users.get(record.userId);
  const membership = user?.memberships.find((candidate) => candidate.tenantId === record.tenantId);
  if (membership === undefined || membership.disabled) {
    throw notFound();
  }
  const ttlSeconds = Math.max(1, Math.floor((record.expiresAt.getTime() - now.getTime()) / 1000));
  const issued = await deps.panelTokens.issueImpersonated({
    userId: record.userId,
    tenantId: record.tenantId,
    role: membership.role,
    impersonation: { id: record.id, mode: record.mode, actorId: record.actor.accountId },
    ttlSeconds,
  });
  return { ...toView(record), accessToken: issued.token };
};

/** La suplantación vigente de la cuenta; 404 si no hay. El banner lee esto del servidor, nunca del navegador. */
export const currentImpersonation = async (deps: CpImpersonationDeps, actor: CpRequestContext): Promise<CpImpersonationView> => {
  const record = await deps.impersonations.findLiveByActor(actor.account.id, deps.clock.now());
  if (record === null) {
    throw notFound();
  }
  return toView(record);
};

/** Termina la suplantación vigente. Si no hay ninguna, no hace nada (idempotente). */
export const endImpersonation = async (deps: CpImpersonationDeps, actor: CpRequestContext, origin: RequestOrigin): Promise<void> => {
  const now = deps.clock.now();
  const record = await deps.impersonations.findLiveByActor(actor.account.id, now);
  if (record === null) {
    return;
  }
  if (!(await deps.impersonations.end(record.id, now))) {
    return;
  }
  await recordAudit(deps, {
    actor: record.actor,
    action: 'impersonation.end',
    resource: { type: 'user', id: record.userId, tenantId: record.tenantId },
    origin,
    impersonationId: record.id,
    reason: null,
    summary: 'Suplantación terminada por quien la inició.',
  });
};
