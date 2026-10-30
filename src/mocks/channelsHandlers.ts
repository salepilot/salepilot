import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { db } from './db';

type Channel = components['schemas']['Channel'];
type Integration = components['schemas']['Integration'];
type ChannelType = Channel['type'];
type ChannelStatus = Channel['status'];
type IntegrationStatus = Integration['status'];
type IntegrationProvider = Integration['provider'];

const CHANNEL_TYPES: readonly ChannelType[] = ['whatsapp', 'instagram', 'messenger', 'webchat'];
const CHANNEL_STATUSES: readonly ChannelStatus[] = ['connected', 'needs_attention', 'disconnected'];
const INTEGRATION_PROVIDERS: readonly IntegrationProvider[] = ['shopify', 'woocommerce', 'custom_webhook'];
const INTEGRATION_STATUSES: readonly IntegrationStatus[] = ['connected', 'syncing', 'sync_error', 'disconnected'];
const INSTAGRAM_FEATURE = 'channels.instagram';
const NAME_MIN = 2;
const NAME_MAX = 80;
const DEFAULT_PAGE_SIZE = 20;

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
    const updated: Channel = { ...channel, ...(body?.status ? { status: body.status } : {}) };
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

    if (body.reconnectChannelId) {
      const existing = db.channels.find((candidate) => candidate.id === body.reconnectChannelId);
      if (!existing) return notFound('Canal no encontrado');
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
      status: 'connected',
      phoneNumber: null,
      accountLabel: null,
      statusReason: null,
      lastSyncAt: null,
    };
    db.channels = [...db.channels, channel];
    return HttpResponse.json({ authorizationUrl: `${origin}/channels?connected=${channel.id}` }, { status: 201 });
  }),

  http.get('/api/v1/integrations', ({ request }) => HttpResponse.json(paginate(db.integrations, new URL(request.url)))),

  http.post('/api/v1/integrations/connect-sessions', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { provider?: IntegrationProvider; name?: string } | null;
    if (!body?.provider || !INTEGRATION_PROVIDERS.includes(body.provider) || !isValidName(body.name)) {
      return invalid('Faltan provider o name, o el nombre no tiene entre 2 y 80 caracteres');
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
    };
    db.integrations = [...db.integrations, integration];
    return HttpResponse.json(
      { authorizationUrl: `${new URL(request.url).origin}/channels?tab=integrations&connected=${integration.id}` },
      { status: 201 },
    );
  }),

  http.patch('/api/v1/integrations/:id', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as { status?: IntegrationStatus } | null;
    const integration = db.integrations.find((candidate) => candidate.id === params.id);
    if (!integration) return notFound('Integración no encontrada');
    if (body?.status && !INTEGRATION_STATUSES.includes(body.status)) return invalid('Estado inválido');
    const updated: Integration = {
      ...integration,
      ...(body?.status ? { status: body.status } : {}),
      ...(body?.status === 'connected' ? { lastSyncAt: new Date().toISOString(), lastErrorCode: null } : {}),
    };
    db.integrations = db.integrations.map((candidate) => (candidate.id === updated.id ? updated : candidate));
    return HttpResponse.json(updated);
  }),
];
