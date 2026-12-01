import { DeliveryError } from '../../../shared/delivery.js';
import { newId } from '../../../shared/ids.js';
import { BOT_LOCK_SECONDS, MESSAGE_TEXT_MAX, previewOf } from '../domain/rules.js';
import type { ConversationRecord, HandoffReason, MessageRecord } from '../domain/types.js';
import type { ConversationChange } from './ports.js';
import type { ConversationDeps } from './useCases.js';

/** Mensajes recientes que el bot lee como contexto. */
const BOT_HISTORY_MESSAGES = 12;

const announce = (deps: ConversationDeps, tenantId: string, conversationId: string): void =>
  deps.events.publish({ type: 'conversation.updated', tenantId, data: { conversationId } });

// ---- Cuando una persona toma lo que atendía el bot ----

/**
 * Campos que registra el traspaso cuando una persona interviene en una conversación que atendía el bot (tomarla, responderla o
 * asignarla): deja de estar diferida y, si no había un traspaso registrado, queda como `agent_takeover`. Así «traspasada» en las métricas se
 * lee del registro y no de que haya escrito alguien.
 */
export const takeoverFields = (conversation: ConversationRecord, now: Date): ConversationChange =>
  conversation.status !== 'bot_active'
    ? {}
    : {
        handoffDeferred: false,
        botUnanswered: 0,
        ...(conversation.handoffRequestedAt === null ? { handoffReason: conversation.handoffReason ?? 'agent_takeover', handoffRequestedAt: now } : {}),
      };

// ---- Lo que el bot ve y hace sobre una conversación ----

export const claimBotTurn = async (deps: ConversationDeps, tenantId: string, id: string): Promise<boolean> => {
  const now = deps.clock.now();
  return deps.store.claimBot(tenantId, id, now, new Date(now.getTime() - BOT_LOCK_SECONDS * 1000));
};

export const releaseBotTurn = (deps: ConversationDeps, tenantId: string, id: string): Promise<void> => deps.store.releaseBot(tenantId, id);

export interface BotContext {
  status: ConversationRecord['status'];
  channel: string;
  /** Hay algo del cliente que el bot todavía no leyó. */
  lastIsCustomer: boolean;
  /** Hasta qué mensaje del cliente incluye este contexto. */
  inboundSeq: number;
  unanswered: number;
  history: Array<{ author: 'customer' | 'bot' | 'agent'; text: string }>;
}

/**
 * Un mensaje que llegó mientras el bot respondía queda en el hilo antes de esa respuesta. Para atenderlo, los del cliente
 * sin leer pasan al final: el modelo responde a lo último que ve del cliente.
 */
const unseenLast = (history: BotContext['history'], unseen: number): BotContext['history'] => {
  if (unseen <= 0 || history.at(-1)?.author === 'customer') return history;
  const moved = new Set(history.filter((item) => item.author === 'customer').slice(-unseen));
  return [...history.filter((item) => !moved.has(item)), ...history.filter((item) => moved.has(item))];
};

/** La conversación como la ve el bot: sin avisos del sistema y sin mensajes de otro negocio (todo se acota por `tenantId`). */
export const loadBotContext = async (deps: ConversationDeps, tenantId: string, id: string): Promise<BotContext | null> => {
  const conversation = await deps.store.find(tenantId, id);
  if (!conversation) return null;
  const page = await deps.store.listMessages(tenantId, id, { limit: BOT_HISTORY_MESSAGES });
  const history: BotContext['history'] = [];
  for (const message of page.items) {
    if (message.author === 'system' || message.content === '') continue;
    history.push({ author: message.author, text: message.content });
  }
  return {
    status: conversation.status,
    channel: conversation.channel,
    lastIsCustomer: conversation.botPending,
    inboundSeq: conversation.inboundSeq,
    unanswered: conversation.botUnanswered,
    history: conversation.botPending ? unseenLast(history, conversation.inboundSeq - conversation.botSeenSeq) : history,
  };
};

export const markBotSeen = (deps: ConversationDeps, tenantId: string, id: string, seq: number): Promise<void> => deps.store.markBotSeen(tenantId, id, seq);

/** Guarda y envía un mensaje del bot por el mismo remitente que las personas. Si el canal falla queda `failed`: el mensaje no se pierde. */
const deliverBotMessage = async (
  deps: ConversationDeps,
  conversation: ConversationRecord,
  text: string,
  extra: { sources: Array<{ type: 'product' | 'policy'; id: string; label: string }>; confidence: number | null },
): Promise<void> => {
  const content = text.slice(0, MESSAGE_TEXT_MAX);
  const message: MessageRecord = {
    id: newId('msg'),
    tenantId: conversation.tenantId,
    conversationId: conversation.id,
    direction: 'outbound',
    author: 'bot',
    type: 'text',
    content,
    mediaUrl: null,
    deliveryStatus: 'pending',
    failureCode: null,
    providerMessageId: null,
    ...(extra.sources.length > 0 ? { sources: extra.sources } : {}),
    confidence: extra.confidence,
    createdAt: deps.clock.now(),
  };
  await deps.store.insertMessage(message);
  let delivered: MessageRecord = message;
  try {
    const sent = await deps.sender.send(conversation, message);
    delivered = { ...message, deliveryStatus: sent.status, providerMessageId: sent.providerMessageId };
  } catch (error) {
    delivered = { ...message, deliveryStatus: 'failed', failureCode: error instanceof DeliveryError ? error.failureCode : 'provider_error' };
  }
  await deps.store.setDelivery(conversation.tenantId, message.id, delivered.deliveryStatus, delivered.failureCode, delivered.providerMessageId);
  // El aviso de «sin leer» es del equipo: lo que responde el bot no lo suma ni lo reinicia; quien espera a una persona sigue esperando.
  await deps.store.touch(conversation.tenantId, conversation.id, { message: delivered, preview: previewOf(content), unread: 0, awaitingReplySince: 'keep', windowEndsAt: 'keep' });
  deps.events.publish({ type: 'message.created', tenantId: conversation.tenantId, data: { conversationId: conversation.id, messageId: message.id } });
};

/** Respuesta del bot: la conversación sigue con el bot. Si una persona la tomó mientras el modelo pensaba, la respuesta se descarta. */
export const replyAsBot = async (
  deps: ConversationDeps,
  tenantId: string,
  id: string,
  reply: { text: string; sources: Array<{ type: 'product' | 'policy'; id: string; label: string }>; confidence: number | null; unanswered: number },
): Promise<void> => {
  const conversation = await deps.store.find(tenantId, id);
  if (!conversation || conversation.status !== 'bot_active') return;
  await deliverBotMessage(deps, conversation, reply.text, { sources: reply.sources, confidence: reply.confidence });
  await deps.store.change(tenantId, id, { statuses: ['bot_active'], assigneeId: 'any' }, { botUnanswered: reply.unanswered }, deps.clock.now());
  announce(deps, tenantId, id);
};

export interface HandoffInput {
  reason: HandoffReason;
  /** El equipo está fuera de horario: la conversación sigue con el bot y queda pendiente. */
  deferred: boolean;
  callbackOffered: boolean;
  notice: 'bot_paused' | null;
}

/**
 * Registra el traspaso con su motivo y avisa al panel (`handoff.requested`). Con `deferred`, la conversación sigue con el bot y solo queda
 * marcada; si no, pasa a la cola del equipo con el momento en que el cliente empezó a esperar. Solo actúa sobre conversaciones del bot o
 * de la cola (nunca sobre una que ya tomó una persona o está cerrada).
 */
export const applyHandoff = async (deps: ConversationDeps, conversation: ConversationRecord, input: HandoffInput): Promise<void> => {
  const now = deps.clock.now();
  const since = conversation.awaitingReplySince ?? conversation.lastMessageAt;
  const alreadyDeferred = conversation.handoffDeferred && input.deferred;
  const change: ConversationChange = input.deferred
    ? {
        handoffReason: input.reason,
        handoffRequestedAt: conversation.handoffRequestedAt ?? now,
        handoffDeferred: true,
        callbackOffered: input.callbackOffered,
        botUnanswered: 0,
      }
    : {
        status: 'waiting_agent',
        assigneeId: null,
        awaitingReplySince: since,
        handoffReason: input.reason,
        handoffRequestedAt: now,
        handoffDeferred: false,
        callbackOffered: false,
        botUnanswered: 0,
      };
  const result = await deps.store.change(conversation.tenantId, conversation.id, { statuses: ['bot_active', 'waiting_agent'], assigneeId: null }, change, now);
  if (result === 'conflict' || result === 'missing') return;
  if (input.notice === 'bot_paused') {
    const notice: MessageRecord = {
      id: newId('msg'),
      tenantId: conversation.tenantId,
      conversationId: conversation.id,
      direction: 'outbound',
      author: 'system',
      type: 'bot_paused',
      content: 'El bot está en pausa: la conversación espera a una persona del equipo.',
      mediaUrl: null,
      deliveryStatus: null,
      failureCode: null,
      providerMessageId: null,
      createdAt: now,
    };
    await deps.store.insertMessage(notice);
    deps.events.publish({ type: 'message.created', tenantId: conversation.tenantId, data: { conversationId: conversation.id, messageId: notice.id } });
  }
  if (!alreadyDeferred) {
    deps.events.publish({ type: 'handoff.requested', tenantId: conversation.tenantId, data: { conversationId: conversation.id, reason: input.reason, deferred: input.deferred } });
  }
  announce(deps, conversation.tenantId, conversation.id);
};

/** Traspaso decidido por el bot: registra, avisa y, si hay texto, se lo envía al cliente por el mismo canal. */
export const handoffByBot = async (deps: ConversationDeps, tenantId: string, id: string, input: HandoffInput & { text: string | null }): Promise<void> => {
  const conversation = await deps.store.find(tenantId, id);
  if (!conversation || conversation.status !== 'bot_active') return;
  await applyHandoff(deps, conversation, input);
  if (input.text !== null && input.text.trim() !== '') {
    const current = (await deps.store.find(tenantId, id)) ?? conversation;
    await deliverBotMessage(deps, current, input.text, { sources: [], confidence: null });
    announce(deps, tenantId, id);
  }
};
