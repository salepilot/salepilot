import { createHmac, timingSafeEqual } from 'node:crypto';
import type { components } from '@salepilot/contract';
import { AppError, storeUnavailable, validationFailed } from '../../../shared/errors.js';
import { enforceRateLimit, type RateLimiter } from '../../../shared/rateLimit/rateLimiter.js';

type Schemas = components['schemas'];

export type AssistantBlock =
  | Schemas['AssistantTextBlock']
  | Schemas['AssistantProductRefsBlock']
  | Schemas['AssistantHandoffNoticeBlock']
  | Schemas['AssistantSourcesBlock'];

/** PROPUESTA (ajustable): protecciones de un canal público que consume IA. */
export const ASSISTANT_LIMITS = {
  textMax: 1_000,
  messagesPerIp: { scope: 'assistant-message', limit: 30, windowSeconds: 600 },
  messagesPerConversation: { scope: 'assistant-conversation', limit: 15, windowSeconds: 60 },
  newPerIp: { scope: 'assistant-new', limit: 10, windowSeconds: 3_600 },
  newPerTenant: { scope: 'assistant-new-tenant', limit: 1_000, windowSeconds: 86_400 },
  streamsPerIp: { scope: 'assistant-stream', limit: 30, windowSeconds: 600 },
  sessionHours: 24,
} as const;

const NOTICES = {
  waiting: 'Te estamos comunicando con una persona del equipo. Te respondemos por este chat.',
  deferred: 'Nuestro equipo no está disponible en este momento. Dejamos tu solicitud registrada.',
  received: 'Recibimos tu mensaje.',
} as const;

export interface VisitorConversation {
  id: string;
  status: 'bot_active' | 'waiting_agent' | 'agent_active' | 'closed';
  handoffDeferred: boolean;
}

export interface AssistantReplyMessage {
  id: string;
  author: string;
  content: string;
  sources?: ReadonlyArray<{ type: 'product' | 'policy'; id: string; label: string }>;
  confidence?: number | null;
}

export interface AssistantDeps {
  /** Tienda publicada del host y si tiene el asesor encendido. */
  shops: { resolve(host: string): Promise<{ tenantId: string; assistantEnabled: boolean }> };
  gate: { requireFeature(tenantId: string, feature: 'store.assistant'): Promise<void> };
  conversations: {
    find(tenantId: string, id: string): Promise<VisitorConversation | null>;
    open(tenantId: string): Promise<VisitorConversation>;
    receive(tenantId: string, id: string, text: string): Promise<string>;
    repliesAfter(tenantId: string, id: string, messageId: string): Promise<AssistantReplyMessage[]>;
    message(tenantId: string, id: string, messageId: string): Promise<AssistantReplyMessage | null>;
    handoff(tenantId: string, id: string): Promise<VisitorConversation>;
  };
  /** Un turno del bot con las mismas reglas de los demás canales: solo catálogo real y nunca confirma ventas. */
  bot: { respond(tenantId: string, conversationId: string): Promise<void> };
  live: { subscribe(tenantId: string, listener: (event: { conversationId: string; messageId: string }) => void): () => void };
  limiter: RateLimiter;
  secret: string;
}

/** La tienda sin asesor (apagado o fuera del plan) responde igual que una tienda no disponible: no revela el plan. */
export const assistantShop = async (deps: AssistantDeps, host: string): Promise<string> => {
  const shop = await deps.shops.resolve(host);
  if (!shop.assistantEnabled) throw storeUnavailable();
  try {
    await deps.gate.requireFeature(shop.tenantId, 'store.assistant');
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 402) throw storeUnavailable();
    throw error;
  }
  return shop.tenantId;
};

/** Prueba de que quien pide es quien abrió la conversación. */
export const conversationToken = (deps: Pick<AssistantDeps, 'secret'>, conversationId: string): string =>
  `cvt_${createHmac('sha256', deps.secret).update(`assistant:${conversationId}`).digest('base64url')}`;

export const isConversationToken = (deps: Pick<AssistantDeps, 'secret'>, conversationId: string, token: string | undefined): boolean => {
  if (!token) return false;
  const expected = Buffer.from(conversationToken(deps, conversationId));
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received);
};

export const blocksOf = (replies: readonly AssistantReplyMessage[]): AssistantBlock[] =>
  replies.flatMap((reply) => {
    const blocks: AssistantBlock[] = [{ type: 'AssistantTextBlock', text: reply.content }];
    const sources = reply.sources ?? [];
    if (sources.length > 0) {
      const productIds = sources.filter((source) => source.type === 'product').map((source) => source.id);
      if (productIds.length > 0) blocks.push({ type: 'AssistantProductRefsBlock', productIds });
      blocks.push({
        type: 'AssistantSourcesBlock',
        sources: sources.map((source) => ({ type: source.type, id: source.id, label: source.label })),
        ...(typeof reply.confidence === 'number' ? { confidence: reply.confidence } : {}),
      });
    }
    return blocks;
  });

export const sendMessage = async (
  deps: AssistantDeps,
  host: string,
  ip: string,
  input: { conversationId?: string | null | undefined; text: string },
  sessionOf: (conversationId: string) => string | undefined,
): Promise<{ conversationId: string; blocks: AssistantBlock[]; replyIds: string[] }> => {
  const tenantId = await assistantShop(deps, host);
  await enforceRateLimit(deps.limiter, ASSISTANT_LIMITS.messagesPerIp, ip);
  const text = input.text.trim();
  if (text === '' || text.length > ASSISTANT_LIMITS.textMax) {
    throw validationFailed([{ field: 'text', error: `Escribe un mensaje de hasta ${ASSISTANT_LIMITS.textMax} caracteres.` }]);
  }
  // Solo continúa quien tiene la sesión de esa conversación; en otro caso empieza una nueva sin decir si existía.
  const requested = input.conversationId ?? null;
  let conversation =
    requested !== null && isConversationToken(deps, requested, sessionOf(requested)) ? await deps.conversations.find(tenantId, requested) : null;
  if (!conversation || conversation.status === 'closed') {
    await enforceRateLimit(deps.limiter, ASSISTANT_LIMITS.newPerIp, ip);
    await enforceRateLimit(deps.limiter, ASSISTANT_LIMITS.newPerTenant, tenantId);
    conversation = await deps.conversations.open(tenantId);
  }
  const { id } = conversation;
  await enforceRateLimit(deps.limiter, ASSISTANT_LIMITS.messagesPerConversation, id);
  const messageId = await deps.conversations.receive(tenantId, id, text);
  await deps.bot.respond(tenantId, id);

  const replies = await deps.conversations.repliesAfter(tenantId, id, messageId);
  const current = await deps.conversations.find(tenantId, id);
  const blocks = blocksOf(replies);
  if (current && (current.status === 'waiting_agent' || (current.status === 'agent_active' && replies.length === 0))) {
    blocks.push({ type: 'AssistantHandoffNoticeBlock', reason: NOTICES.waiting });
  } else if (current?.handoffDeferred) {
    blocks.push({ type: 'AssistantHandoffNoticeBlock', reason: NOTICES.deferred });
  }
  if (blocks.length === 0) blocks.push({ type: 'AssistantTextBlock', text: NOTICES.received });
  return { conversationId: id, blocks, replyIds: replies.map((reply) => reply.id) };
};

export const requestHandoff = async (
  deps: AssistantDeps,
  host: string,
  ip: string,
  input: { conversationId: string; reason?: string | null | undefined },
  session: string | undefined,
): Promise<{ status: string }> => {
  const tenantId = await assistantShop(deps, host);
  await enforceRateLimit(deps.limiter, ASSISTANT_LIMITS.messagesPerIp, ip);
  const conversation = isConversationToken(deps, input.conversationId, session)
    ? await deps.conversations.find(tenantId, input.conversationId)
    : null;
  if (!conversation || conversation.status === 'closed') throw storeUnavailable();
  const reason = input.reason?.trim().slice(0, ASSISTANT_LIMITS.textMax);
  // El motivo lo escribió quien visita: queda en el hilo como mensaje suyo, no como dato del sistema.
  if (reason) await deps.conversations.receive(tenantId, conversation.id, reason);
  return { status: (await deps.conversations.handoff(tenantId, conversation.id)).status };
};
