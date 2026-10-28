import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { db } from './db';

type Channel = components['schemas']['Channel'];
type ChannelType = Channel['type'];
type ChannelStatus = Channel['status'];
type IntegrationStatus = components['schemas']['Integration']['status'];

/** Canales que permite el plan del mock; al pasar de aquí responde 402 plan_limit_reached. */
const MOCK_CHANNEL_LIMIT = 3;
const CHANNEL_TYPES: readonly ChannelType[] = ['whatsapp', 'instagram', 'messenger', 'webchat'];
const CHANNEL_STATUSES: readonly ChannelStatus[] = ['connected', 'needs_attention', 'disconnected'];
const INTEGRATION_STATUSES: readonly IntegrationStatus[] = ['connected', 'syncing', 'sync_error', 'disconnected'];

const notFound = (message: string) =>
  HttpResponse.json({ code: 'not_found', message, requestId: 'req_404' }, { status: 404 });

export const channelsHandlers = [
  http.get('/api/v1/channels', () => HttpResponse.json({ items: db.channels, nextCursor: null })),

  http.patch('/api/v1/channels/:id', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as { status?: ChannelStatus } | null;
    const channel = db.channels.find((candidate) => candidate.id === params.id);
    if (!channel) return notFound('Canal no encontrado');
    if (body?.status && !CHANNEL_STATUSES.includes(body.status)) {
      return HttpResponse.json({ code: 'validation_error', message: 'Estado inválido', requestId: 'req_422' }, { status: 422 });
    }
    const updated: Channel = { ...channel, ...(body?.status ? { status: body.status } : {}) };
    db.channels = db.channels.map((candidate) => (candidate.id === updated.id ? updated : candidate));
    return HttpResponse.json(updated);
  }),

  // POST /channels/connect-sessions (propuesta 0.2.0): el "proveedor" del mock devuelve a /channels?connected=<id>
  http.post('/api/v1/channels/connect-sessions', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { type?: ChannelType; name?: string } | null;
    if (!body?.type || !CHANNEL_TYPES.includes(body.type) || !body.name?.trim()) {
      return HttpResponse.json({ code: 'validation_error', message: 'Faltan type o name', requestId: 'req_422' }, { status: 422 });
    }
    if (db.channels.length >= MOCK_CHANNEL_LIMIT) {
      return HttpResponse.json(
        { code: 'plan_limit_reached', message: 'Tu plan no permite más canales', requestId: 'req_402' },
        { status: 402 },
      );
    }
    const channel: Channel = { id: `ch_${Date.now()}`, type: body.type, name: body.name.trim(), status: 'connected', phoneNumber: null, lastSyncAt: null };
    db.channels = [...db.channels, channel];
    return HttpResponse.json({ authorizationUrl: `${new URL(request.url).origin}/channels?connected=${channel.id}` }, { status: 201 });
  }),

  http.get('/api/v1/integrations', () => HttpResponse.json({ items: db.integrations, nextCursor: null })),

  http.patch('/api/v1/integrations/:id', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as { status?: IntegrationStatus } | null;
    const integration = db.integrations.find((candidate) => candidate.id === params.id);
    if (!integration) return notFound('Integración no encontrada');
    if (body?.status && !INTEGRATION_STATUSES.includes(body.status)) {
      return HttpResponse.json({ code: 'validation_error', message: 'Estado inválido', requestId: 'req_422' }, { status: 422 });
    }
    const updated = {
      ...integration,
      ...(body?.status ? { status: body.status } : {}),
      ...(body?.status === 'connected' ? { lastSyncAt: new Date().toISOString() } : {}),
    };
    db.integrations = db.integrations.map((candidate) => (candidate.id === updated.id ? updated : candidate));
    return HttpResponse.json(updated);
  }),
];
