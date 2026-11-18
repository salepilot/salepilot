import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import type { components } from '@/shared/api';
import { db } from './db';

type Opportunity = components['schemas']['Opportunity'];

const PAGE_SIZE_DEFAULT = 20;
const CURSOR_PREFIX = 'cur_';

const error = (status: number, code: string, message: string, requestId: string) =>
  HttpResponse.json({ code, message, requestId }, { status });
const notFound = () => error(404, 'not_found', 'Oportunidad no encontrada', 'req_opp_404');

/** Sin la función `crm.pipeline` la superficie no se expone (el servidor decide; el front solo refleja). */
const featureGate = () => {
  if (!db.billingEntitlements.features['crm.pipeline']) {
    return error(402, 'feature_not_in_plan', 'Tu plan no incluye el pipeline de ventas', 'req_opp_402');
  }
  return null;
};

const offsetFrom = (cursor: string | null): number => Number(cursor?.replace(CURSOR_PREFIX, '') ?? '0') || 0;

const statusUpdateSchema = z.object({
  status: z.enum(['lost']),
});

export const opportunitiesHandlers = [
  http.get('/api/v1/crm/opportunities', ({ request }) => {
    const gate = featureGate();
    if (gate) return gate;
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const intent = url.searchParams.get('intent');
    const conversationId = url.searchParams.get('conversationId');
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const offset = offsetFrom(url.searchParams.get('cursor'));
    const limit = Number(url.searchParams.get('limit')) || PAGE_SIZE_DEFAULT;

    const matches = db.opportunities.filter(
      (opportunity) =>
        (!status || opportunity.status === status) &&
        (!intent || opportunity.intent === intent) &&
        (!conversationId || opportunity.conversationId === conversationId) &&
        (!q || opportunity.contactName.toLowerCase().includes(q) || opportunity.contactPhone.includes(q)),
    );
    matches.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return HttpResponse.json({
      items: matches.slice(offset, offset + limit),
      nextCursor: offset + limit < matches.length ? `${CURSOR_PREFIX}${offset + limit}` : null,
    });
  }),

  http.get('/api/v1/crm/opportunities/:id', ({ params }) => {
    const gate = featureGate();
    if (gate) return gate;
    const opportunity = db.opportunities.find((item) => item.id === params.id);
    return opportunity ? HttpResponse.json(opportunity) : notFound();
  }),

  http.put('/api/v1/crm/opportunities/:id/status', async ({ params, request }) => {
    const gate = featureGate();
    if (gate) return gate;
    const opportunity = db.opportunities.find((item) => item.id === params.id);
    if (!opportunity) return notFound();

    const parsed = statusUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return error(422, 'validation_error', 'Solo se puede marcar como perdida', 'req_opp_422');
    }
    if (opportunity.status === 'won') {
      return error(409, 'invalid_transition', 'Una oportunidad ganada no se puede editar', 'req_opp_409');
    }

    const updated: Opportunity = { ...opportunity, status: 'lost', updatedAt: new Date().toISOString() };
    db.opportunities = db.opportunities.map((item) => (item.id === updated.id ? updated : item));
    return HttpResponse.json(updated);
  }),
];
