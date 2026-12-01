import type { components } from '@salepilot/contract';
import { newId } from '../../../shared/ids.js';
import { notFound, validationFailed, versionConflict } from '../../../shared/errors.js';
import { arePoliciesComplete, validatePolicyLinks } from '../domain/rules.js';
import type { StorePolicies, StoreSettingsRecord } from '../domain/types.js';
import { ensureSettings, toView, type StoreDeps, type StoreSettingsView } from './settingsUseCases.js';

type PolicyKey = components['schemas']['StorePolicyKey'];
type PolicyVersionView = components['schemas']['StorePolicyVersion'];
type PolicyLinks = components['schemas']['StorePolicyLinksUpdate'];

/** PROPUESTA (ajustable): versiones que se listan (todas se conservan: prueban qué aceptó cada comprador). */
const LISTED_VERSIONS = 200;
const UNKNOWN_PUBLISHER = 'Sin registro';

interface Actor {
  tenantId: string;
  userId: string;
}

/**
 * Guarda la copia inmutable de la versión vigente. Es idempotente por negocio y número de versión: si ya existe, no
 * cambia. Una tienda sin textos publicados no tiene versiones.
 */
export const recordPolicyVersion = async (deps: StoreDeps, record: StoreSettingsRecord, userId: string | null): Promise<void> => {
  if (record.policiesUpdatedAt === null) return;
  await deps.policyVersions.insertIfAbsent({
    id: newId('polv'),
    tenantId: record.tenantId,
    version: record.policiesVersion,
    policies: record.policies,
    publishedAt: record.policiesUpdatedAt,
    publishedByName: (userId === null ? null : await deps.people.nameOf(userId)) ?? UNKNOWN_PUBLISHER,
  });
};

/** Una tienda publicada exige todos los documentos: si alguno queda vacío, vuelve a borrador. */
const settle = async (deps: StoreDeps, record: StoreSettingsRecord): Promise<StoreSettingsView> => {
  if (record.status === 'published' && !arePoliciesComplete(record.policies)) {
    const draft = await deps.settings.setStatus(record.tenantId, 'draft', deps.clock.now());
    if (draft === 'missing') throw notFound();
    return toView(deps, draft);
  }
  return toView(deps, record);
};

export const updatePolicy = async (
  deps: StoreDeps,
  actor: Actor,
  key: PolicyKey,
  input: { policiesVersion: number; content: string },
): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const current = await ensureSettings(deps, actor.tenantId);
  if (current.policiesVersion !== input.policiesVersion) throw versionConflict();
  // El mismo texto no crea una versión: el editor puede reenviar sin cambios.
  if (current.policies[key] === input.content) return toView(deps, current);

  // La versión que se reemplaza queda guardada aunque se haya publicado antes de que existiera el historial.
  await recordPolicyVersion(deps, current, null);
  const policies: StorePolicies = { ...current.policies, [key]: input.content };
  const saved = await deps.settings.setPolicies(actor.tenantId, policies, input.policiesVersion, deps.clock.now());
  if (saved === 'conflict') throw versionConflict();
  if (saved === 'missing') throw notFound();
  await recordPolicyVersion(deps, saved, actor.userId);
  return settle(deps, saved);
};

export const updatePolicyLinks = async (deps: StoreDeps, tenantId: string, input: PolicyLinks): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(tenantId);
  const problems = validatePolicyLinks(input);
  if (problems.length > 0) throw validationFailed(problems);
  await ensureSettings(deps, tenantId);
  const saved = await deps.settings.setPolicyLinks(
    tenantId,
    { pqrChannelUrl: input.pqrChannelUrl, termsUrl: input.termsUrl, privacyUrl: input.privacyUrl },
    input.policiesVersion,
    deps.clock.now(),
  );
  if (saved === 'conflict') throw versionConflict();
  if (saved === 'missing') throw notFound();
  return toView(deps, saved);
};

export const listPolicyVersions = async (deps: StoreDeps, tenantId: string): Promise<{ items: PolicyVersionView[] }> => {
  const current = await ensureSettings(deps, tenantId);
  // Repara un historial incompleto (versión publicada antes del historial o un corte entre guardar y copiar).
  await recordPolicyVersion(deps, current, null);
  const versions = await deps.policyVersions.list(tenantId, LISTED_VERSIONS);
  return {
    items: versions.map((version) => ({
      id: version.id,
      version: version.version,
      publishedAt: version.publishedAt.toISOString(),
      publishedByName: version.publishedByName,
      isCurrent: version.version === current.policiesVersion,
    })),
  };
};

/** Publica de nuevo el contenido de una versión como versión nueva: el historial no se reescribe. */
export const restorePolicyVersion = async (
  deps: StoreDeps,
  actor: Actor,
  versionId: string,
  input: { version: number },
): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const current = await ensureSettings(deps, actor.tenantId);
  if (current.version !== input.version) throw versionConflict();
  const source = await deps.policyVersions.find(actor.tenantId, versionId);
  if (!source) throw notFound();

  await recordPolicyVersion(deps, current, null);
  const saved = await deps.settings.restorePolicies(actor.tenantId, source.policies, input.version, deps.clock.now());
  if (saved === 'conflict') throw versionConflict();
  if (saved === 'missing') throw notFound();
  await recordPolicyVersion(deps, saved, actor.userId);
  return settle(deps, saved);
};
