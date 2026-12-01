import type { components } from '@salepilot/contract';
import { notFound } from '../../../shared/errors.js';
import type { ExtensionDefinition } from '../domain/extensions.js';
import { resolvePublishedStore } from './publicUseCases.js';
import { ensureSettings, type StoreDeps } from './settingsUseCases.js';

type AdminView = components['schemas']['StoreExtensionAdmin'];
type PublicList = components['schemas']['StoreExtensionPublicList'];

const toAdmin = ({ id, name, description, slot }: ExtensionDefinition, enabled: readonly string[]): AdminView => ({
  id,
  name,
  description,
  slot,
  enabled: enabled.includes(id),
});

export const listExtensions = async (deps: StoreDeps, tenantId: string): Promise<{ items: AdminView[] }> => {
  const { enabledExtensions } = await ensureSettings(deps, tenantId);
  return { items: deps.extensions.map((extension) => toAdmin(extension, enabledExtensions)) };
};

export const setExtension = async (deps: StoreDeps, tenantId: string, extensionId: string, enabled: boolean): Promise<AdminView> => {
  await deps.gate.requireWritable(tenantId);
  const extension = deps.extensions.find((item) => item.id === extensionId);
  if (!extension) throw notFound();
  await ensureSettings(deps, tenantId);
  const saved = await deps.settings.setExtension(tenantId, extensionId, enabled, deps.clock.now());
  if (saved === 'missing') throw notFound();
  return toAdmin(extension, saved.enabledExtensions);
};

/** Tienda pública: solo las que el propietario encendió y siguen registradas. */
export const listPublicExtensions = async (deps: StoreDeps, host: string): Promise<PublicList> => {
  const { enabledExtensions } = await resolvePublishedStore(deps, host);
  return {
    items: deps.extensions
      .filter((extension) => enabledExtensions.includes(extension.id))
      .map(({ id, slot, name, src, height }) => ({ id, slot, name, src, height })),
  };
};
