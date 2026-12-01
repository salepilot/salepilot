import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { notFound, validationFailed, versionConflict } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import type { Clock } from '../../auth/application/ports.js';
import {
  DEFAULT_DESIGN_ID,
  DEFAULT_DESIGN_TOKENS,
  DESIGN_POLICY,
  paletteContrastErrors,
  type DesignDraftRecord,
  type DesignTokens,
  type DesignVersionRecord,
} from '../domain/design.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { assertVersion } from './concurrency.js';
import type { AuditStore, CpDesignStore } from './ports.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';

export interface CpDesignDeps {
  design: CpDesignStore;
  audit: AuditStore;
  clock: Clock;
}

export type CpDesignVersionView = JsonResponse<'cpDesignActive', 200>;
export type CpDesignDraftView = JsonResponse<'cpDesignDraftGet', 200>;

const DEFAULT_VERSION_AT = '1970-01-01T00:00:00.000Z';

const defaultVersion = (active: boolean): CpDesignVersionView => ({
  id: DEFAULT_DESIGN_ID,
  tokens: DEFAULT_DESIGN_TOKENS,
  note: 'Valores por defecto de la plataforma.',
  publishedAt: DEFAULT_VERSION_AT,
  publishedBy: null,
  active,
  isDefault: true,
});

const toVersionView = (record: DesignVersionRecord, active: boolean): CpDesignVersionView => ({
  id: record.id,
  tokens: record.tokens,
  note: record.note,
  publishedAt: record.publishedAt.toISOString(),
  publishedBy: record.publishedBy,
  active,
  isDefault: false,
});

const toDraftView = (draft: DesignDraftRecord): CpDesignDraftView => ({
  tokens: draft.tokens,
  version: draft.version,
  updatedAt: draft.updatedAt.toISOString(),
  baseVersionId: draft.baseVersionId,
});

/** El contrato valida la forma y los valores cerrados; aquí se exige además el contraste AA de la paleta. */
const assertAccessible = (tokens: DesignTokens): void => {
  const errors = paletteContrastErrors(tokens.palette);
  if (errors.length > 0) {
    throw validationFailed(errors);
  }
};

export const activeDesign = async (deps: CpDesignDeps): Promise<CpDesignVersionView> => {
  const id = await deps.design.activeVersionId();
  const record = id === null ? null : await deps.design.getVersion(id);
  return record === null ? defaultVersion(true) : toVersionView(record, true);
};

/** El borrador de la cuenta; si nunca guardó uno, parte de la versión activa con la versión 0. */
export const getDraft = async (deps: CpDesignDeps, actor: CpRequestContext): Promise<CpDesignDraftView> => {
  const draft = await deps.design.getDraft(actor.account.id);
  if (draft !== null) {
    return toDraftView(draft);
  }
  const id = await deps.design.activeVersionId();
  const active = id === null ? null : await deps.design.getVersion(id);
  return {
    tokens: active ? active.tokens : DEFAULT_DESIGN_TOKENS,
    version: 0,
    updatedAt: deps.clock.now().toISOString(),
    baseVersionId: active ? active.id : null,
  };
};

export const putDraft = async (
  deps: CpDesignDeps,
  actor: CpRequestContext,
  tokens: DesignTokens,
  expectedVersion: number,
): Promise<CpDesignDraftView> => {
  assertAccessible(tokens);
  const existing = await deps.design.getDraft(actor.account.id);
  assertVersion(existing ? existing.version : 0, expectedVersion);
  const baseVersionId = await deps.design.activeVersionId();
  const saved = await deps.design.saveDraft(actor.account.id, tokens, baseVersionId, expectedVersion, deps.clock.now());
  if (saved === 'conflict') {
    throw versionConflict();
  }
  return toDraftView(saved);
};

/**
 * Publica el borrador: lo revalida, crea una versión inmutable y la activa. `If-Match` exige la versión del borrador que
 * se revisó. Un registro de Audit Log.
 */
export const publishDraft = async (
  deps: CpDesignDeps,
  actor: CpRequestContext,
  note: string,
  expectedVersion: number,
  origin: RequestOrigin,
): Promise<CpDesignVersionView> => {
  const clean = note.trim();
  if (clean.length < DESIGN_POLICY.noteMinLength || clean.length > DESIGN_POLICY.noteMaxLength) {
    throw validationFailed([{ field: 'note', error: `La nota debe tener entre ${DESIGN_POLICY.noteMinLength} y ${DESIGN_POLICY.noteMaxLength} caracteres.` }]);
  }
  const draft = await deps.design.getDraft(actor.account.id);
  if (draft === null) {
    throw notFound();
  }
  assertVersion(draft.version, expectedVersion);
  assertAccessible(draft.tokens);
  const record: DesignVersionRecord = {
    id: newId('dsv'),
    tokens: draft.tokens,
    note: clean,
    publishedAt: deps.clock.now(),
    publishedBy: actor.account.role,
  };
  await deps.design.insertVersion(record);
  await deps.design.setActiveVersionId(record.id);
  await recordAudit(deps, {
    actor: { accountId: actor.account.id, role: actor.account.role },
    action: 'design.publish',
    resource: { type: 'design_version', id: record.id, tenantId: null },
    origin,
    impersonationId: null,
    reason: clean,
    summary: 'Versión de diseño publicada y activa.',
  });
  return toVersionView(record, true);
};

export const listVersions = async (deps: CpDesignDeps): Promise<CpDesignVersionView[]> => {
  const [activeId, versions] = await Promise.all([deps.design.activeVersionId(), deps.design.listVersions(DESIGN_POLICY.historyLimit)]);
  return versions.map((record) => toVersionView(record, record.id === activeId));
};

/** Reactiva una versión existente sin modificarla (`default` vuelve a los valores compilados). Un registro de Audit Log. */
export const rollbackDesign = async (
  deps: CpDesignDeps,
  actor: CpRequestContext,
  input: { versionId: string; reason: string },
  origin: RequestOrigin,
): Promise<CpDesignVersionView> => {
  const reason = cleanReason(input.reason);
  const target = input.versionId === DEFAULT_DESIGN_ID ? null : await deps.design.getVersion(input.versionId);
  if (input.versionId !== DEFAULT_DESIGN_ID && target === null) {
    throw notFound();
  }
  await deps.design.setActiveVersionId(target === null ? null : target.id);
  await recordAudit(deps, {
    actor: { accountId: actor.account.id, role: actor.account.role },
    action: 'design.rollback',
    resource: { type: 'design_version', id: input.versionId, tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: 'Versión de diseño reactivada.',
  });
  return target === null ? defaultVersion(true) : toVersionView(target, true);
};
