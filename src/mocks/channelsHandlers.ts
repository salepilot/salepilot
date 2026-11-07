import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { isDevEnvironmentActive } from '@/shared/config/devEnvironment';
import { panelPath } from '@/shared/navigation';
import { db } from './db';

type Channel = components['schemas']['Channel'];
type Integration = components['schemas']['Integration'];
type ChannelType = Channel['type'];
type ChannelStatus = Channel['status'];
type IntegrationStatus = Integration['status'];
type IntegrationProvider = Integration['provider'];

const CHANNEL_TYPES: readonly ChannelType[] = ['whatsapp', 'instagram', 'messenger', 'webchat'];
const CHANNEL_STATUSES: readonly ChannelStatus[] = ['connected', 'needs_attention', 'disconnected'];
const INTEGRATION_PROVIDERS: readonly IntegrationProvider[] = [
  'shopify', 'woocommerce', 'custom_webhook', 'servientrega', 'coordinadora', 'interrapidisimo', 'siigo', 'alegra', 'meta_catalog', 'google_merchant',
];
/** Proveedores que el negocio conecta con sus propias credenciales (no usan OAuth de SalePilot). */
const CREDENTIAL_PROVIDERS: readonly IntegrationProvider[] = ['servientrega', 'coordinadora', 'interrapidisimo', 'siigo', 'alegra'];
/** Función del plan que exige cada tipo de integración nuevo (el servidor real decide). */
type FeatureKey = keyof typeof db.billingEntitlements.features;
const PROVIDER_FEATURES: Partial<Record<IntegrationProvider, FeatureKey>> = {
  servientrega: 'integrations.shipping',
  coordinadora: 'integrations.shipping',
  interrapidisimo: 'integrations.shipping',
  siigo: 'integrations.invoicing',
  alegra: 'integrations.invoicing',
  meta_catalog: 'integrations.catalog.meta',
  google_merchant: 'integrations.catalog.google',
};
/** Para probar el error: con este secreto el "proveedor" simulado rechaza las credenciales (422 invalid_credentials). */
export const MOCK_INVALID_SECRET = 'credencial-invalida';
const INTEGRATION_STATUSES: readonly IntegrationStatus[] = ['connected', 'syncing', 'sync_error', 'disconnected'];
const INSTAGRAM_FEATURE = 'channels.instagram';
const NAME_MIN = 2;
const NAME_MAX = 80;
const DEFAULT_PAGE_SIZE = 20;
const WEBHOOK_URL_MAX = 2048;
const SECRET_MIN = 16;
const SECRET_MAX = 128;
const CUSTOM_WEBHOOK_FEATURE = 'connectors.custom_webhook';

type CustomWebhookUpdate = components['schemas']['CustomWebhookUpdate'];
type CustomWebhookCreate = components['schemas']['CustomWebhookCreate'];
type ProviderCredentials = components['schemas']['ProviderCredentials'];

/** Campos que el contrato exige por proveedor y cuáles son claves (largo mínimo 8). Debe coincidir con api/openapi.yaml. */
const CREDENTIAL_SHAPE: Partial<Record<IntegrationProvider, { required: readonly string[]; secrets: readonly string[] }>> = {
  servientrega: { required: ['identifier', 'secret'], secrets: ['secret'] },
  coordinadora: { required: ['identifier', 'secret'], secrets: ['secret'] },
  interrapidisimo: { required: ['identifier', 'secret'], secrets: ['secret'] },
  siigo: { required: ['username', 'accessKey'], secrets: ['accessKey'] },
  alegra: { required: ['email', 'token'], secrets: ['token'] },
};

const credentialsRejected = (provider: IntegrationProvider, credentials: Partial<ProviderCredentials> | undefined) => {
  const shape = CREDENTIAL_SHAPE[provider];
  const fields: Record<string, unknown> = { ...credentials };
  const text = (name: string): string => {
    const value = fields[name];
    return typeof value === 'string' ? value : '';
  };
  if (!shape || shape.required.some((name) => text(name).trim() === '') || shape.secrets.some((name) => text(name).length < 8 || text(name).length > 512)) {
    return invalid('Revisa los datos de la cuenta: faltan campos o la clave debe tener entre 8 y 512 caracteres');
  }
  if (Object.values(fields).some((value) => value === MOCK_INVALID_SECRET)) {
    return HttpResponse.json(
      { code: 'invalid_credentials', message: 'El proveedor rechazó las credenciales', requestId: 'req_422' },
      { status: 422 },
    );
  }
  return null;
};

/** Un canal de catálogo publica los productos activos del catálogo real; nada más. */
const publishedProductsOf = (provider: IntegrationProvider): number | null =>
  provider === 'meta_catalog' || provider === 'google_merchant'
    ? db.products.filter((product) => product.status === 'active').length
    : null;

const PRIVATE_HOST = /^(localhost|.+\.(local|internal|localhost)|127\..+|10\..+|192\.168\..+|169\.254\..+|172\.(1[6-9]|2\d|3[01])\..+|0\.0\.0\.0|\[::1\])$/i;

/** Simula la protección SSRF del servidor: solo https y host público (sin direcciones locales ni privadas). */
const isPublicHttpsUrl = (value: string): boolean => {
  if (value.length > WEBHOOK_URL_MAX) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname.includes('.') && !PRIVATE_HOST.test(parsed.hostname);
  } catch {
    return false;
  }
};

const webhookFieldsError = (url: string | undefined, secret: string | undefined) => {
  const fields: string[] = [];
  if (!url || !isPublicHttpsUrl(url)) fields.push('url');
  if (!secret || secret.length < SECRET_MIN || secret.length > SECRET_MAX) fields.push('signingSecret');
  if (fields.length === 0) return null;
  return HttpResponse.json(
    {
      code: fields.includes('url') ? 'invalid_webhook_url' : 'validation_error',
      message: 'Revisa la dirección y el secreto del webhook',
      requestId: 'req_422',
      details: { fields },
    },
    { status: 422 },
  );
};

const notFound = (message: string) =>
  HttpResponse.json({ code: 'not_found', message, requestId: 'req_404' }, { status: 404 });

const invalid = (message: string) =>
  HttpResponse.json({ code: 'validation_error', message, requestId: 'req_422' }, { status: 422 });

const paywall = (code: 'plan_limit_reached' | 'feature_not_in_plan', message: string) =>
  HttpResponse.json({ code, message, requestId: 'req_402' }, { status: 402 });

const isValidName = (name: string | undefined): name is string => {
  const length = name?.trim().length ?? 0;
  return length >= NAME_MIN && length <= NAME_MAX;
};

/** Paginación por cursor (índice opaco) como la del contrato. */
const paginate = <T>(items: readonly T[], url: URL) => {
  const limit = Number(url.searchParams.get('limit')) || DEFAULT_PAGE_SIZE;
  const start = Number(url.searchParams.get('cursor')) || 0;
  const end = start + limit;
  return { items: items.slice(start, end), nextCursor: end < items.length ? String(end) : null };
};

export const channelsHandlers = [
  http.get('/api/v1/channels', ({ request }) => HttpResponse.json(paginate(db.channels, new URL(request.url)))),

  http.patch('/api/v1/channels/:id', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as { status?: ChannelStatus } | null;
    const channel = db.channels.find((candidate) => candidate.id === params.id);
    if (!channel) return notFound('Canal no encontrado');
    if (body?.status && !CHANNEL_STATUSES.includes(body.status)) return invalid('Estado inválido');
    // Volver a «connected» (autorizar o reconectar) limpia el aviso de atención, como haría el servidor.
    const updated: Channel = {
      ...channel,
      ...(body?.status ? { status: body.status } : {}),
      ...(body?.status === 'connected' ? { statusReason: null } : {}),
    };
    db.channels = db.channels.map((candidate) => (candidate.id === updated.id ? updated : candidate));
    return HttpResponse.json(updated);
  }),

  http.delete('/api/v1/channels/:id', ({ params }) => {
    if (!db.channels.some((candidate) => candidate.id === params.id)) return notFound('Canal no encontrado');
    db.channels = db.channels.filter((candidate) => candidate.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),

  // El "proveedor" del mock devuelve a /channels?connected=<id>. Reconectar renueva el canal y no gasta cupo.
  http.post('/api/v1/channels/connect-sessions', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { type?: ChannelType; name?: string; reconnectChannelId?: string } | null;
    if (!body?.type || !CHANNEL_TYPES.includes(body.type) || !isValidName(body.name)) {
      return invalid('Faltan type o name, o el nombre no tiene entre 2 y 80 caracteres');
    }
    const origin = new URL(request.url).origin;
    // En desarrollo el "proveedor" es una página simulada: ahí se autoriza (o se rechaza) y el canal queda conectado.
    const simulateProvider = isDevEnvironmentActive();
    const providerUrl = (channelId: string, mode: 'connect' | 'reconnect') =>
      `${origin}${panelPath.devProvider()}?${new URLSearchParams({ channel: channelId, type: body.type ?? '', name: body.name ?? '', mode })}`;

    if (body.reconnectChannelId) {
      const existing = db.channels.find((candidate) => candidate.id === body.reconnectChannelId);
      if (!existing) return notFound('Canal no encontrado');
      if (simulateProvider) return HttpResponse.json({ authorizationUrl: providerUrl(existing.id, 'reconnect') }, { status: 201 });
      db.channels = db.channels.map((candidate) =>
        candidate.id === existing.id ? { ...candidate, status: 'connected', statusReason: null, lastSyncAt: new Date().toISOString() } : candidate,
      );
      return HttpResponse.json({ authorizationUrl: `${origin}/channels?connected=${existing.id}` }, { status: 201 });
    }

    const { limits, features } = db.billingEntitlements;
    if (body.type === 'instagram' && features[INSTAGRAM_FEATURE] === false) {
      return paywall('feature_not_in_plan', 'Tu plan no incluye este canal');
    }
    if (db.channels.length >= limits.channels) return paywall('plan_limit_reached', 'Tu plan no permite más canales');

    const channel: Channel = {
      id: `ch_${Date.now()}`,
      type: body.type,
      name: body.name.trim(),
      // Con el proveedor simulado el canal queda sin conectar hasta que se autoriza; si se rechaza, se elimina.
      status: simulateProvider ? 'disconnected' : 'connected',
      phoneNumber: null,
      accountLabel: null,
      statusReason: null,
      lastSyncAt: null,
    };
    db.channels = [...db.channels, channel];
    if (simulateProvider) return HttpResponse.json({ authorizationUrl: providerUrl(channel.id, 'connect') }, { status: 201 });
    return HttpResponse.json({ authorizationUrl: `${origin}/channels?connected=${channel.id}` }, { status: 201 });
  }),

  http.get('/api/v1/integrations', ({ request }) => HttpResponse.json(paginate(db.integrations, new URL(request.url)))),

  http.post('/api/v1/integrations/connect-sessions', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { provider?: IntegrationProvider; name?: string } | null;
    if (!body?.provider || !INTEGRATION_PROVIDERS.includes(body.provider) || !isValidName(body.name)) {
      return invalid('Faltan provider o name, o el nombre no tiene entre 2 y 80 caracteres');
    }
    if (body.provider === 'custom_webhook') return invalid('El webhook propio se crea en /integrations/custom-webhook');
    if (CREDENTIAL_PROVIDERS.includes(body.provider)) return invalid('Este proveedor se crea en /integrations/credentials');
    const requiredFeature = PROVIDER_FEATURES[body.provider];
    if (requiredFeature && db.billingEntitlements.features[requiredFeature] === false) {
      return paywall('feature_not_in_plan', 'Tu plan no incluye esta integración');
    }
    if (db.integrations.length >= db.billingEntitlements.limits.connectors) {
      return paywall('plan_limit_reached', 'Tu plan no permite más integraciones');
    }
    const integration: Integration = {
      id: `int_${Date.now()}`,
      provider: body.provider,
      name: body.name.trim(),
      status: 'connected',
      lastErrorCode: null,
      lastSyncAt: null,
      publishedProducts: publishedProductsOf(body.provider),
    };
    db.integrations = [...db.integrations, integration];
    return HttpResponse.json(
      { authorizationUrl: `${new URL(request.url).origin}/channels?tab=integrations&connected=${integration.id}` },
      { status: 201 },
    );
  }),

  http.post('/api/v1/integrations/custom-webhook', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as Partial<CustomWebhookCreate> | null;
    if (!body || !isValidName(body.name)) return invalid('El nombre debe tener entre 2 y 80 caracteres');
    if (db.billingEntitlements.features[CUSTOM_WEBHOOK_FEATURE] === false) {
      return paywall('feature_not_in_plan', 'Tu plan no incluye el webhook propio');
    }
    if (db.integrations.length >= db.billingEntitlements.limits.connectors) {
      return paywall('plan_limit_reached', 'Tu plan no permite más integraciones');
    }
    const rejected = webhookFieldsError(body.url, body.signingSecret);
    if (rejected) return rejected;
    // El secreto se descarta aquí: el servidor real lo cifra y nunca lo devuelve.
    const integration: Integration = {
      id: `int_${Date.now()}`,
      provider: 'custom_webhook',
      name: body.name.trim(),
      status: 'connected',
      lastErrorCode: null,
      lastSyncAt: null,
      endpointUrl: body.url ?? null,
    };
    db.integrations = [...db.integrations, integration];
    return HttpResponse.json(integration, { status: 201 });
  }),

  http.post('/api/v1/integrations/credentials', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { provider?: IntegrationProvider; name?: string; credentials?: Partial<ProviderCredentials> } | null;
    if (!body?.provider || !CREDENTIAL_PROVIDERS.includes(body.provider) || !isValidName(body.name)) {
      return invalid('Falta un proveedor válido o el nombre no tiene entre 2 y 80 caracteres');
    }
    const requiredFeature = PROVIDER_FEATURES[body.provider];
    if (requiredFeature && db.billingEntitlements.features[requiredFeature] === false) {
      return paywall('feature_not_in_plan', 'Tu plan no incluye esta integración');
    }
    if (db.integrations.length >= db.billingEntitlements.limits.connectors) {
      return paywall('plan_limit_reached', 'Tu plan no permite más integraciones');
    }
    const rejected = credentialsRejected(body.provider, body.credentials);
    if (rejected) return rejected;
    // Las credenciales se descartan aquí: el servidor real las cifra y nunca las devuelve.
    const integration: Integration = {
      id: `int_${Date.now()}`,
      provider: body.provider,
      name: body.name.trim(),
      status: 'connected',
      lastErrorCode: null,
      lastSyncAt: null,
    };
    db.integrations = [...db.integrations, integration];
    return HttpResponse.json(integration, { status: 201 });
  }),

  http.put('/api/v1/integrations/:id/credentials', async ({ params, request }) => {
    const integration = db.integrations.find((candidate) => candidate.id === params.id);
    if (!integration || !CREDENTIAL_PROVIDERS.includes(integration.provider)) return notFound('Integración no encontrada');
    const body = (await request.json().catch(() => null)) as { credentials?: Partial<ProviderCredentials> } | null;
    const rejected = credentialsRejected(integration.provider, body?.credentials);
    if (rejected) return rejected;
    const updated: Integration = { ...integration, status: 'connected', lastErrorCode: null };
    db.integrations = db.integrations.map((candidate) => (candidate.id === updated.id ? updated : candidate));
    return HttpResponse.json(updated);
  }),

  http.put('/api/v1/integrations/:id/custom-webhook', async ({ params, request }) => {
    const integration = db.integrations.find((candidate) => candidate.id === params.id);
    if (!integration || integration.provider !== 'custom_webhook') return notFound('Integración no encontrada');
    const body = (await request.json().catch(() => null)) as Partial<CustomWebhookUpdate> | null;
    const rejected = webhookFieldsError(body?.url, body?.signingSecret);
    if (rejected) return rejected;
    const updated: Integration = { ...integration, status: 'connected', lastErrorCode: null, endpointUrl: body?.url ?? null };
    db.integrations = db.integrations.map((candidate) => (candidate.id === updated.id ? updated : candidate));
    return HttpResponse.json(updated);
  }),

  http.patch('/api/v1/integrations/:id', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as { status?: IntegrationStatus } | null;
    const integration = db.integrations.find((candidate) => candidate.id === params.id);
    if (!integration) return notFound('Integración no encontrada');
    if (body?.status && !INTEGRATION_STATUSES.includes(body.status)) return invalid('Estado inválido');
    const updated: Integration = {
      ...integration,
      ...(body?.status ? { status: body.status } : {}),
      ...(body?.status === 'connected'
        ? { lastSyncAt: new Date().toISOString(), lastErrorCode: null, publishedProducts: publishedProductsOf(integration.provider) }
        : {}),
    };
    db.integrations = db.integrations.map((candidate) => (candidate.id === updated.id ? updated : candidate));
    return HttpResponse.json(updated);
  }),
];
