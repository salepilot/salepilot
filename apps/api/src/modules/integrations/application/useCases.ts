import { z } from 'zod';
import type { components } from '@salepilot/contract';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { invalidProviderCredentials, invalidWebhookUrl, notFound, providerUnavailable, validationFailed } from '../../../shared/errors.js';
import { UpstreamError } from '../../../shared/http/httpClient.js';
import { newId } from '../../../shared/ids.js';
import { INTEGRATIONS_PAGE_MAX, featureOf, isCarrier, isInvoicer, isPublicIp, isSafeWebhookUrlShape, kindOf, secretField } from '../domain/rules.js';
import type { IntegrationProvider, IntegrationRecord, IntegrationView, ProviderSecrets } from '../domain/types.js';
import type { Clock, HostResolver, IntegrationEntitlements, IntegrationStore, ProviderGateways } from './ports.js';

type Schemas = components['schemas'];

export interface IntegrationDeps {
  store: IntegrationStore;
  cipher: FieldCipher;
  gateways: ProviderGateways;
  resolver: HostResolver;
  plan: IntegrationEntitlements;
  clock: Clock;
}

export interface Actor {
  tenantId: string;
  userId: string;
}

export const toIntegrationView = (record: IntegrationRecord): IntegrationView => ({
  id: record.id,
  name: record.name,
  provider: record.provider,
  status: record.status,
  publishedProducts: null,
  lastErrorCode: record.lastErrorCode,
  lastSyncAt: record.lastSyncAt ? record.lastSyncAt.toISOString() : null,
  endpointUrl: record.endpointUrl,
});

// ---- Secretos: viajan cifrados por campo y solo se descifran para llamar al proveedor ----

const carrierShape = z.object({ identifier: z.string().trim().min(1).max(200), secret: z.string().min(8).max(256), accountCode: z.string().trim().max(64).nullish() }).strict();
const alegraShape = z.object({ email: z.string().trim().email().max(200), token: z.string().min(8).max(256) }).strict();
const siigoShape = z.object({ username: z.string().trim().email().max(200), accessKey: z.string().min(8).max(512) }).strict();

/** Las credenciales deben tener la forma del proveedor (422 con los campos que no cuadran): nunca se mezclan formas. */
const parseSecrets = (provider: IntegrationProvider, raw: unknown): ProviderSecrets => {
  if (isCarrier(provider)) {
    const parsed = carrierShape.safeParse(raw);
    if (parsed.success) return { kind: 'carrier', identifier: parsed.data.identifier, secret: parsed.data.secret, accountCode: parsed.data.accountCode ? parsed.data.accountCode : null };
  } else if (provider === 'alegra') {
    const parsed = alegraShape.safeParse(raw);
    if (parsed.success) return { kind: 'alegra', email: parsed.data.email, token: parsed.data.token };
  } else if (provider === 'siigo') {
    const parsed = siigoShape.safeParse(raw);
    if (parsed.success) return { kind: 'siigo', username: parsed.data.username, accessKey: parsed.data.accessKey };
  }
  throw validationFailed([{ field: 'credentials', error: 'Las credenciales no corresponden a este proveedor.' }]);
};

const plainFields = (secrets: ProviderSecrets): Record<string, string> => {
  switch (secrets.kind) {
    case 'carrier':
      return { identifier: secrets.identifier, secret: secrets.secret, ...(secrets.accountCode === null ? {} : { accountCode: secrets.accountCode }) };
    case 'alegra':
      return { email: secrets.email, token: secrets.token };
    case 'siigo':
      return { username: secrets.username, accessKey: secrets.accessKey };
  }
};

const seal = (deps: IntegrationDeps, tenantId: string, integrationId: string, fields: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, deps.cipher.encrypt({ tenantId, field: secretField(integrationId, name) }, value)]));

const unseal = (deps: IntegrationDeps, record: IntegrationRecord): Record<string, string> =>
  Object.fromEntries(Object.entries(record.sealed).map(([name, value]) => [name, deps.cipher.decrypt({ tenantId: record.tenantId, field: secretField(record.id, name) }, value)]));

/** Credenciales descifradas de una integración de transportadora o facturación. Lanza si no se pueden leer (llave perdida). */
export const secretsOf = (deps: IntegrationDeps, record: IntegrationRecord): ProviderSecrets => {
  const fields = unseal(deps, record);
  if (isCarrier(record.provider)) return { kind: 'carrier', identifier: fields['identifier'] ?? '', secret: fields['secret'] ?? '', accountCode: fields['accountCode'] ?? null };
  if (record.provider === 'alegra') return { kind: 'alegra', email: fields['email'] ?? '', token: fields['token'] ?? '' };
  return { kind: 'siigo', username: fields['username'] ?? '', accessKey: fields['accessKey'] ?? '' };
};

/** Pregunta al proveedor si las credenciales sirven. Que no responda es 502; que las rechace, 422 sin decir el valor. */
const verifyWithProvider = async (deps: IntegrationDeps, provider: IntegrationProvider, secrets: ProviderSecrets): Promise<void> => {
  if (!isCarrier(provider) && !isInvoicer(provider)) throw notFound();
  let verdict: 'valid' | 'rejected';
  try {
    verdict = await deps.gateways.verify(provider, secrets);
  } catch (error) {
    if (error instanceof UpstreamError) throw providerUnavailable();
    throw error;
  }
  if (verdict === 'rejected') {
    throw invalidProviderCredentials([{ field: 'credentials', error: 'El proveedor no reconoce estas credenciales.' }]);
  }
};

// ---- Lectura ----

export const listIntegrations = async (
  deps: IntegrationDeps,
  tenantId: string,
  query: { limit?: number | undefined; cursor?: string | undefined },
): Promise<{ items: IntegrationView[]; nextCursor: string | null }> => {
  const page = await deps.store.list(tenantId, { limit: Math.min(Math.max(query.limit ?? 20, 1), INTEGRATIONS_PAGE_MAX), ...(query.cursor ? { cursor: query.cursor } : {}) });
  return { items: page.items.map(toIntegrationView), nextCursor: page.next };
};

// ---- Crear ----

/** Función del plan y cupo `connectors`, en ese orden: la prueba vencida o un plan sin la función se dicen antes que el cupo. */
const admit = async (deps: IntegrationDeps, tenantId: string, provider: IntegrationProvider): Promise<void> => {
  const feature = featureOf(provider);
  if (feature === null) await deps.plan.requireWritable(tenantId);
  else await deps.plan.requireFeature(tenantId, feature);
  await deps.plan.requireWithinLimit(tenantId, 'connectors', await deps.store.countActive(tenantId));
};

const newRecord = (deps: IntegrationDeps, tenantId: string, name: string, provider: IntegrationProvider): IntegrationRecord => {
  const now = deps.clock.now();
  return {
    id: newId('int'),
    tenantId,
    name: name.trim(),
    provider,
    status: 'connected',
    lastErrorCode: null,
    lastSyncAt: null,
    endpointUrl: null,
    sealed: {},
    createdAt: now,
    updatedAt: now,
  };
};

const insertOrConflict = async (deps: IntegrationDeps, record: IntegrationRecord): Promise<IntegrationView> => {
  if ((await deps.store.insert(record)) === 'duplicate') {
    throw validationFailed([{ field: 'provider', error: 'Ya conectaste este proveedor. Reemplaza sus credenciales en lugar de crear otra conexión.' }]);
  }
  return toIntegrationView(record);
};

/** Conectar una transportadora o un proveedor de facturación con las credenciales del negocio (de solo escritura). */
export const createCredentialsIntegration = async (deps: IntegrationDeps, actor: Actor, input: Schemas['IntegrationCredentialsCreate']): Promise<IntegrationView> => {
  await admit(deps, actor.tenantId, input.provider);
  const secrets = parseSecrets(input.provider, input.credentials);
  await verifyWithProvider(deps, input.provider, secrets);
  const record = newRecord(deps, actor.tenantId, input.name, input.provider);
  record.sealed = seal(deps, actor.tenantId, record.id, plainFields(secrets));
  return insertOrConflict(deps, record);
};

/** Reemplaza las credenciales: las anteriores dejan de usarse al guardar y la conexión vuelve a estar sana. */
export const updateCredentialsIntegration = async (deps: IntegrationDeps, actor: Actor, id: string, input: Schemas['IntegrationCredentialsUpdate']): Promise<IntegrationView> => {
  await deps.plan.requireWritable(actor.tenantId);
  const current = await deps.store.find(actor.tenantId, id);
  if (!current || (!isCarrier(current.provider) && !isInvoicer(current.provider))) throw notFound();
  const secrets = parseSecrets(current.provider, input.credentials);
  await verifyWithProvider(deps, current.provider, secrets);
  const updated = await deps.store.update(actor.tenantId, id, { sealed: seal(deps, actor.tenantId, id, plainFields(secrets)), status: 'connected', lastErrorCode: null }, deps.clock.now());
  if (!updated) throw notFound();
  return toIntegrationView(updated);
};

// ---- Webhook propio ----

/**
 * La dirección debe ser `https` y pública: forma segura y, además, que el nombre resuelva SOLO a direcciones públicas (una sola privada la
 * rechaza). Se vuelve a comprobar en cada envío, porque el DNS puede cambiar después de guardarla.
 */
export const assertPublicWebhookUrl = async (resolver: HostResolver, raw: string): Promise<void> => {
  if (!isSafeWebhookUrlShape(raw)) throw invalidWebhookUrl();
  let addresses: string[];
  try {
    addresses = await resolver.addresses(new URL(raw).hostname);
  } catch {
    throw invalidWebhookUrl();
  }
  if (addresses.length === 0 || !addresses.every(isPublicIp)) throw invalidWebhookUrl();
};

export const createCustomWebhookIntegration = async (deps: IntegrationDeps, actor: Actor, input: Schemas['CustomWebhookCreate']): Promise<IntegrationView> => {
  await admit(deps, actor.tenantId, 'custom_webhook');
  const url = input.url.trim();
  await assertPublicWebhookUrl(deps.resolver, url);
  const record = newRecord(deps, actor.tenantId, input.name, 'custom_webhook');
  record.endpointUrl = url;
  record.sealed = seal(deps, actor.tenantId, record.id, { signingSecret: input.signingSecret });
  return insertOrConflict(deps, record);
};

/** Cambia la dirección o rota el secreto: el anterior deja de usarse de inmediato. Otro proveedor responde 404. */
export const updateCustomWebhookIntegration = async (deps: IntegrationDeps, actor: Actor, id: string, input: Schemas['CustomWebhookUpdate']): Promise<IntegrationView> => {
  await deps.plan.requireWritable(actor.tenantId);
  const current = await deps.store.find(actor.tenantId, id);
  if (!current || current.provider !== 'custom_webhook') throw notFound();
  const url = input.url.trim();
  await assertPublicWebhookUrl(deps.resolver, url);
  const updated = await deps.store.update(
    actor.tenantId,
    id,
    { endpointUrl: url, sealed: seal(deps, actor.tenantId, id, { signingSecret: input.signingSecret }), status: 'connected', lastErrorCode: null },
    deps.clock.now(),
  );
  if (!updated) throw notFound();
  return toIntegrationView(updated);
};

// ---- Estado y conexión con OAuth ----

/**
 * La persona solo conecta o desconecta. `syncing` y `sync_error` los pone el sistema. Reconectar una integración desconectada vuelve a gastar
 * el cupo `connectors`.
 */
export const updateIntegrationStatus = async (deps: IntegrationDeps, actor: Actor, id: string, input: { status?: IntegrationView['status'] | undefined }): Promise<IntegrationView> => {
  await deps.plan.requireWritable(actor.tenantId);
  const current = await deps.store.find(actor.tenantId, id);
  if (!current) throw notFound();
  if (input.status !== 'connected' && input.status !== 'disconnected') {
    throw validationFailed([{ field: 'status', error: 'Solo puedes conectar o desconectar una integración.' }]);
  }
  if (input.status === current.status) return toIntegrationView(current);
  if (input.status === 'connected' && current.status === 'disconnected') {
    await deps.plan.requireWithinLimit(actor.tenantId, 'connectors', await deps.store.countActive(actor.tenantId));
  }
  const updated = await deps.store.update(actor.tenantId, id, { status: input.status, ...(input.status === 'connected' ? { lastErrorCode: null } : {}) }, deps.clock.now());
  if (!updated) throw notFound();
  return toIntegrationView(updated);
};

/**
 * `POST /integrations/connect-sessions`: solo los proveedores de OAuth (Shopify, WooCommerce, catálogo de Meta y Google Merchant). Los demás
 * se crean por sus propias rutas (422). Exige la función y el cupo del plan. **La conexión con esos proveedores aún no está implementada:** necesita
 * las aplicaciones de SalePilot registradas en cada uno (cuenta real), así que responde 502 `provider_error` sin crear nada.
 */
export const createIntegrationConnectSession = async (deps: IntegrationDeps, actor: Actor, input: { provider: IntegrationProvider; name: string }): Promise<never> => {
  if (kindOf(input.provider) === 'webhook' || kindOf(input.provider) === 'shipping' || kindOf(input.provider) === 'invoicing') {
    throw validationFailed([
      { field: 'provider', error: kindOf(input.provider) === 'webhook' ? 'El webhook propio se crea con su propia ruta, sin OAuth.' : 'Las transportadoras y la facturación se conectan con las credenciales del negocio, no con OAuth.' },
    ]);
  }
  await admit(deps, actor.tenantId, input.provider);
  throw providerUnavailable();
};
