import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import type { components } from '@/shared/api';
import { db } from './db';
import { getDevState } from './devState';
import { MOCK_CURRENT_USER_ID } from './fixtures/team';

type Conversation = components['schemas']['Conversation'];
type Message = components['schemas']['Message'];

const assignmentRequestSchema = z.object({
  assigneeId: z.string().min(1).nullable(),
});

const callbackRequestSchema = z.object({
  conversationId: z.string().min(1),
  preferredAt: z.string().min(1),
  notes: z.string().max(500).optional(),
});

const PAGE_SIZE_DEFAULT = 20;
const CURSOR_PREFIX = 'cur_';

const error = (status: number, code: string, message: string, requestId: string) =>
  HttpResponse.json({ code, message, requestId }, { status });
const notFound = () => error(404, 'not_found', 'Conversación no encontrada', 'req_404');

const offsetFrom = (cursor: string | null): number => Number(cursor?.replace(CURSOR_PREFIX, '') ?? '0') || 0;

const replaceConversation = (updated: Conversation) => {
  db.conversations = db.conversations.map((c) => (c.id === updated.id ? updated : c));
  return updated;
};

export const conversationsHandlers = [
  http.get('/api/v1/conversations', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const channel = url.searchParams.get('channel');
    const assignee = url.searchParams.get('assignee');
    const sort = url.searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
    const unreplied = url.searchParams.get('unreplied') === 'true';
    const contactId = url.searchParams.get('contactId');
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const offset = offsetFrom(url.searchParams.get('cursor'));
    const limit = Number(url.searchParams.get('limit')) || PAGE_SIZE_DEFAULT;

    const matches = db.conversations.filter(
      (c) =>
        (!status || c.status === status) &&
        (!channel || c.channel === channel) &&
        (!assignee || (assignee === 'unassigned' ? !c.assigneeId : c.assigneeId === assignee)) &&
        (!contactId || c.contactId === contactId) &&
        (!unreplied || c.lastMessageDirection === 'inbound') &&
        (!q || c.contactName.toLowerCase().includes(q) || c.contactPhone.includes(q)),
    );
    matches.sort((a, b) => {
      const difference = new Date(a.lastMessageAt).getTime() - new Date(b.lastMessageAt).getTime();
      return sort === 'oldest' ? difference : -difference;
    });
    return HttpResponse.json({
      items: matches.slice(offset, offset + limit),
      nextCursor: offset + limit < matches.length ? `${CURSOR_PREFIX}${offset + limit}` : null,
    });
  }),

  http.get('/api/v1/conversations/:id', ({ params }) => {
    const conversation = db.conversations.find((c) => c.id === params.id);
    return conversation ? HttpResponse.json(conversation) : notFound();
  }),

  http.get('/api/v1/conversations/:id/messages', ({ params, request }) => {
    if (!db.conversations.some((c) => c.id === params.id)) return notFound();
    const url = new URL(request.url);
    const all = db.conversationMessages[String(params.id)] ?? [];
    const limit = Number(url.searchParams.get('limit')) || 30;
    const offset = offsetFrom(url.searchParams.get('cursor'));
    // Del más reciente al más antiguo: la página siguiente trae mensajes anteriores.
    const newestFirst = [...all].reverse();
    const page = newestFirst.slice(offset, offset + limit).reverse();
    return HttpResponse.json({
      items: page,
      nextCursor: offset + limit < newestFirst.length ? `${CURSOR_PREFIX}${offset + limit}` : null,
    });
  }),

  http.post('/api/v1/conversations/:id/messages', async ({ params, request }) => {
    const state = getDevState();
    if (state.subscriptionStatus === 'trial_expired' || state.subscriptionStatus === 'canceled' || state.subscriptionStatus === 'past_due') {
      return error(402, 'payment_required', 'Suscripción requerida para enviar mensajes', 'req_402');
    }
    const conversation = db.conversations.find((c) => c.id === params.id);
    if (!conversation) return notFound();
    const body = (await request.json().catch(() => null)) as { text?: string } | null;
    const text = body?.text?.trim() ?? '';
    if (!text) return error(422, 'validation_error', 'El mensaje no puede estar vacío', 'req_422');

    const now = new Date().toISOString();
    const message: Message = {
      id: `msg_${Date.now()}`,
      conversationId: conversation.id,
      direction: 'outbound',
      author: 'agent',
      type: 'text',
      content: text,
      deliveryStatus: 'sent',
      createdAt: now,
    };
    db.conversationMessages[conversation.id] = [...(db.conversationMessages[conversation.id] ?? []), message];
    replaceConversation({ ...conversation, lastMessageAt: now, lastMessagePreview: text });
    return HttpResponse.json(message, { status: 201 });
  }),

  http.post('/api/v1/callbacks', async ({ request }) => {
    const parsed = callbackRequestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return error(422, 'validation_error', 'La devolución de llamada no es válida', 'req_callback_422');
    }
    const conversation = db.conversations.find((item) => item.id === parsed.data.conversationId);
    if (!conversation) return notFound();
    if (!conversation.handoffDeferred) {
      return error(409, 'handoff_not_deferred', 'La conversación no tiene un traspaso diferido', 'req_callback_409');
    }
    if (!conversation.callbackAvailable) {
      return error(409, 'callback_unavailable', 'La devolución de llamada ya fue solicitada', 'req_callback_409');
    }

    const createdAt = new Date().toISOString();
    const callback: components['schemas']['CallbackRequest'] = {
      id: `cb_${db.callbackRequests.length + 1}`,
      conversationId: conversation.id,
      contactName: conversation.contactName,
      contactPhone: conversation.contactPhone,
      preferredAt: parsed.data.preferredAt,
      notes: parsed.data.notes ?? '',
      status: 'pending',
      createdAt,
    };
    db.callbackRequests = [callback, ...db.callbackRequests];
    replaceConversation({
      ...conversation,
      callbackAvailable: false,
      callbackRequestedAt: createdAt,
      callbackPreferredAt: parsed.data.preferredAt,
    });
    return HttpResponse.json(callback, { status: 201 });
  }),

  http.post('/api/v1/conversations/:id/take', ({ params }) => {
    const conversation = db.conversations.find((c) => c.id === params.id);
    if (!conversation) return notFound();
    if (conversation.assigneeId && conversation.assigneeId !== MOCK_CURRENT_USER_ID) {
      return error(409, 'conversation_already_taken', 'La conversación ya está tomada por otro asesor', 'req_409');
    }
    return HttpResponse.json(
      replaceConversation({
        ...conversation,
        status: 'agent_active',
        assigneeId: MOCK_CURRENT_USER_ID,
        handoffReason: null,
        handoffDeferred: false,
        callbackAvailable: false,
      }),
    );
  }),

  http.patch('/api/v1/conversations/:id/assignment', async ({ params, request }) => {
    const conversation = db.conversations.find((c) => c.id === params.id);
    if (!conversation) return notFound();

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return error(422, 'validation_error', 'La asignación es obligatoria', 'req_422');
    }

    const parsedBody = assignmentRequestSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return error(422, 'validation_error', 'La asignación es obligatoria', 'req_422');
    }
    const { assigneeId } = parsedBody.data;

    if (assigneeId !== null) {
      const member = db.team.find((candidate) => candidate.id === assigneeId);
      if (!member || member.status !== 'active') {
        return error(409, 'assignee_unavailable', 'El integrante no está activo', 'req_409');
      }
    }

    const updated: Conversation = {
      ...conversation,
      assigneeId,
      status: assigneeId ? 'agent_active' : 'waiting_agent',
      handoffReason: assigneeId ? null : conversation.handoffReason,
      handoffDeferred: false,
      callbackAvailable: false,
    };
    return HttpResponse.json(replaceConversation(updated));
  }),

  http.post('/api/v1/conversations/:id/release', ({ params }) => {
    const conversation = db.conversations.find((c) => c.id === params.id);
    if (!conversation) return notFound();
    return HttpResponse.json(
      replaceConversation({ ...conversation, status: 'bot_active', assigneeId: null, handoffDeferred: false, callbackAvailable: false }),
    );
  }),

  http.post('/api/v1/conversations/:id/close', ({ params }) => {
    const conversation = db.conversations.find((c) => c.id === params.id);
    if (!conversation) return notFound();
    return HttpResponse.json(
      replaceConversation({ ...conversation, status: 'closed', handoffDeferred: false, callbackAvailable: false }),
    );
  }),
];
