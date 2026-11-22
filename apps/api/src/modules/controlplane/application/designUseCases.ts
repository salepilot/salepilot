import { GLOBAL_SCOPE, type CpPermission } from '@salepilot/auth-rbac';
import type { JsonResponse } from '../../../shared/contractTypes.js';
import type { Clock } from '../../../shared/clock.js';
import { newId } from '../../../shared/ids.js';
import { notFound, validationFailed, versionConflict } from '../../../shared/errors.js';
import {
  contrastProblems,
  DEFAULT_DESIGN_PUBLISHED_AT,
  DEFAULT_DESIGN_TOKENS,
  DEFAULT_DESIGN_VERSION_ID,
  DESIGN_POLICY,
  normalizeTokens,
  type DesignDraftRecord,
  type DesignTokens,
  type DesignVersionRecord,
} from '../domain/design.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { requireScope } from './scope.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';
import type { AuditStore, CpDesignStore } from './ports.js';

export interface CpDesignDeps {
  design: CpDesignStore;
  audit: AuditStore;
  clock: Clock;
}

export type CpDesignVersionView = JsonResponse<'cpDesignActive', 200>;
export type CpDesignDraftView = JsonResponse<'cpDesignDraftGet', 200>;

const requireGlobal = (actor: CpRequestContext, permission: CpPermission): void => requireScope(actor, permission, GLOBAL_SCOPE);

const defaultVersion = (): DesignVersionRecord => ({
  id: DEFAULT_DESIGN_VERSION_ID,
  tokens: DEFAULT_DESIGN_TOKENS,
  note: 'Valores por defecto de la plataforma.',
  publishedAt: DEFAULT_DESIGN_PUBLISHED_AT,
  publishedBy: null,
});

const toVersionView = (record: DesignVersionRecord, activeId: string | null): CpDesignVersionView => ({
  id: record.id,
  tokens: record.tokens,
  note: record.note,
  publishedAt: record.publishedAt.toISOString(),
  publishedBy: record.publishedBy,
  active: record.id === (activeId ?? DEFAULT_DESIGN_VERSION_ID),
  isDefault: record.id === DEFAULT_DESIGN_VERSION_ID,
});

const toDraftView = (draft: DesignDraftRecord): CpDesignDraftView => ({
  tokens: draft.tokens,
  version: draft.version,
  updatedAt: draft.updatedAt.toISOString(),
  baseVersionId: draft.baseVersionId,
});

const resolve = async (deps: CpDesignDeps, id: string): Promise<DesignVersionRecord | null> =>
  id === DEFAULT_DESIGN_VERSION_ID ? defaultVersion() : deps.design.getVersion(id);

/** Versión publicada y activa; sin ninguna publicada, los valores por defecto (permiso `design:read`). */
export const getActiveDesign = async (deps: CpDesignDeps, actor: CpRequestContext): Promise<CpDesignVersionView> => {
  requireGlobal(actor, 'design:read');
  const activeId = await deps.design.activeVersionId();
  const record = activeId === null ? null : await deps.design.getVersion(activeId);
  return toVersionView(record ?? defaultVersion(), record?.id ?? null);
};

/** Borrador de la cuenta; 404 si todavía no tiene uno (la pantalla ofrece crearlo desde la versión activa). */
export const getDraft = async (deps: CpDesignDeps, actor: CpRequestContext): Promise<CpDesignDraftView> => {
  requireGlobal(actor, 'design:read');
  const draft = await deps.design.getDraft(actor.account.id);
  if (draft === null) throw notFound();
  return toDraftView(draft);
};

/**
 * Guarda el borrador (permiso `design:edit_draft`). Valida el contraste AA (422 con el campo) y la versión (409,
 * atómico; 0 = aún sin borrador). El borrador no cambia nada visible hasta que se publica.
 */
export const saveDraft = async (deps: CpDesignDeps, actor: CpRequestContext, tokens: DesignTokens, expectedVersion: number): Promise<CpDesignDraftView> => {
  requireGlobal(actor, 'design:edit_draft');
  const clean = normalizeTokens(tokens);
  const problems = contrastProblems(clean);
  if (problems.length > 0) throw validationFailed(problems);
  const before = await deps.design.getDraft(actor.account.id);
  if ((before?.version ?? 0) !== expectedVersion) throw versionConflict();
  const activeId = await deps.design.activeVersionId();
  if ((await deps.design.saveDraft(actor.account.id, expectedVersion, clean, activeId, deps.clock.now())) === 'conflict') throw versionConflict();
  const after = await deps.design.getDraft(actor.account.id);
  if (after === null) throw notFound();
  return toDraftView(after);
};

/**
 * Publica el borrador (permiso `design:publish`): revalida, crea una versión inmutable y la activa. Reclama el borrador
 * con su versión (409 si otro lo cambió o ya lo publicó). Nota obligatoria y registro en el Audit Log; si este falla,
 * se deshace la publicación.
 */
export const publishDraft = async (
  deps: CpDesignDeps,
  actor: CpRequestContext,
  rawNote: string,
  expectedVersion: number,
  origin: RequestOrigin,
): Promise<CpDesignVersionView> => {
  requireGlobal(actor, 'design:publish');
  const note = rawNote.trim();
  if (note.length < DESIGN_POLICY.noteMinLength || note.length > DESIGN_POLICY.noteMaxLength) {
    throw validationFailed([{ field: 'note', error: `La nota debe tener entre ${DESIGN_POLICY.noteMinLength} y ${DESIGN_POLICY.noteMaxLength} caracteres.` }]);
  }
  const draft = await deps.design.getDraft(actor.account.id);
  if (draft === null) throw notFound();
  if (draft.version !== expectedVersion) throw versionConflict();
  const problems = contrastProblems(draft.tokens);
  if (problems.length > 0) throw validationFailed(problems);
  if ((await deps.design.countVersions()) >= DESIGN_POLICY.maxVersions) {
    throw validationFailed([{ field: 'note', error: `El historial llegó a ${DESIGN_POLICY.maxVersions} versiones.` }]);
  }
  const now = deps.clock.now();
  const version: DesignVersionRecord = { id: newId('dsv'), tokens: draft.tokens, note, publishedAt: now, publishedBy: actor.account.id };
  const previousActive = await deps.design.activeVersionId();
  // Reclamar el borrador antes de publicar: dos publicaciones con la misma versión no pasan las dos.
  if ((await deps.design.saveDraft(actor.account.id, draft.version, draft.tokens, version.id, now)) === 'conflict') throw versionConflict();
  await deps.design.insertVersion(version);
  await deps.design.setActive(version.id);
  try {
    await recordAudit(deps, {
      actor: { accountId: actor.account.id, role: actor.account.role },
      action: 'design.publish',
      resource: { type: 'design', id: version.id, tenantId: null },
      origin,
      impersonationId: null,
      reason: note,
      summary: `Versión de diseño publicada y activa (antes: ${previousActive ?? DEFAULT_DESIGN_VERSION_ID}).`,
    });
  } catch (error) {
    await deps.design.setActive(previousActive);
    await deps.design.deleteVersion(version.id);
    await deps.design.saveDraft(actor.account.id, draft.version + 1, draft.tokens, draft.baseVersionId, now);
    throw error;
  }
  return toVersionView(version, version.id);
};

/** Historial, de la más reciente a la más antigua; la versión por defecto va al final. */
export const listVersions = async (deps: CpDesignDeps, actor: CpRequestContext): Promise<{ items: CpDesignVersionView[] }> => {
  requireGlobal(actor, 'design:read');
  const activeId = await deps.design.activeVersionId();
  const published = await deps.design.listVersions();
  return { items: [...published, defaultVersion()].map((record) => toVersionView(record, activeId)) };
};

/**
 * Reactiva una versión existente sin modificarla (permiso `design:publish`). Motivo obligatorio y Audit Log; si la
 * versión ya es la activa, 409. Si el Audit Log falla, se restaura la activa anterior.
 */
export const rollbackDesign = async (
  deps: CpDesignDeps,
  actor: CpRequestContext,
  versionId: string,
  rawReason: string,
  origin: RequestOrigin,
): Promise<CpDesignVersionView> => {
  requireGlobal(actor, 'design:publish');
  const reason = cleanReason(rawReason);
  const target = await resolve(deps, versionId);
  if (target === null) throw notFound();
  const previousActive = await deps.design.activeVersionId();
  if ((previousActive ?? DEFAULT_DESIGN_VERSION_ID) === target.id) throw versionConflict();
  await deps.design.setActive(target.id === DEFAULT_DESIGN_VERSION_ID ? null : target.id);
  try {
    await recordAudit(deps, {
      actor: { accountId: actor.account.id, role: actor.account.role },
      action: 'design.rollback',
      resource: { type: 'design', id: target.id, tenantId: null },
      origin,
      impersonationId: null,
      reason,
      summary: `Versión de diseño reactivada (antes: ${previousActive ?? DEFAULT_DESIGN_VERSION_ID}).`,
    });
  } catch (error) {
    await deps.design.setActive(previousActive);
    throw error;
  }
  return toVersionView(target, target.id);
};
