import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { db } from './db';
import { getMockAuthUser } from './authHandlers';
import { buildMetricsSummary, dayKey, parseRange, type MetricsRange } from './metrics';

const DAY_MS = 86400000;
const DAYS_BY_RANGE: Record<MetricsRange, number> = { '7d': 7, '30d': 30, '90d': 90 };
const EDIT_ROLES = ['owner', 'admin'];

const bodySchema = z.object({ status: z.enum(['active', 'paused']) });

/** Estado y métricas del bot (propuesta 0.3.1): el servidor decide; el mock calcula sobre sus conversaciones. */
export const botStatusHandlers = [
  http.get('/api/v1/bot/status', () => HttpResponse.json(db.botStatus)),

  http.put('/api/v1/bot/status', async ({ request }) => {
    const role = getMockAuthUser()?.role;
    if (role && !EDIT_ROLES.includes(role)) {
      return HttpResponse.json(
        { code: 'forbidden', message: 'No tienes permisos suficientes para realizar esta acción.', requestId: 'req_bot_status_403' },
        { status: 403 },
      );
    }
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return HttpResponse.json({ code: 'validation_error', message: 'Estado inválido', requestId: 'req_bot_status_422' }, { status: 422 });
    }
    db.botStatus = { status: parsed.data.status, updatedAt: new Date().toISOString() };
    return HttpResponse.json(db.botStatus);
  }),

  http.get('/api/v1/bot/metrics', ({ request }) => {
    const range = parseRange(new URL(request.url).searchParams.get('range'));
    const since = dayKey(Date.now() - (DAYS_BY_RANGE[range] - 1) * DAY_MS);
    const inRange = db.conversations.filter((conversation) => dayKey(conversation.lastMessageAt) >= since);
    // Hubo traspaso si la conversación tiene motivo de traspaso o está en manos de una persona, aunque ya se haya cerrado.
    const handoffs = inRange.filter(
      (conversation) => Boolean(conversation.handoffReason) || conversation.status === 'waiting_agent' || conversation.status === 'agent_active',
    ).length;
    const conversationsHandled = inRange.length;
    const resolutionRate = conversationsHandled === 0 ? 0 : Math.round(((conversationsHandled - handoffs) / conversationsHandled) * 100) / 100;
    const { kpis } = buildMetricsSummary({ orders: db.orders, conversations: db.conversations, messages: db.conversationMessages, range });
    return HttpResponse.json({ range, conversationsHandled, handoffs, resolutionRate, avgResponseSeconds: Math.round(kpis.avgResponseTimeSeconds.current) });
  }),
];
