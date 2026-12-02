import { isBotOpenAt, isTeamOpenAt } from '../domain/hours.js';
import type { BotConfigBody } from '../domain/types.js';
import { decideBotReply, type BotDecision, type EngineDeps } from './replyEngine.js';
import { bodyOf, botMode, getBotConfig, type BotDeps } from './useCases.js';

/** Vueltas máximas de un mismo turno: un mensaje del cliente que llega mientras el bot responde se atiende en la vuelta siguiente. */
const MAX_ROUNDS = 3;

const engineOf = (deps: BotDeps): EngineDeps => ({ llm: deps.llm, catalog: deps.catalog, meter: deps.meter, maxOutputTokens: deps.maxOutputTokens });

/** La configuración PUBLICADA (nunca el borrador) es la única que lee el bot en vivo. */
const publishedConfig = async (deps: BotDeps, tenantId: string): Promise<BotConfigBody> => bodyOf(await getBotConfig(deps, tenantId));

/** ¿Hay personas del equipo para atender por este canal ahora? (La devolución de llamada valida el horario con esto.) */
export const isTeamAvailable = async (deps: BotDeps, tenantId: string, channel: string, at: Date): Promise<boolean> =>
  isTeamOpenAt(await publishedConfig(deps, tenantId), channel, at);

/** Aplica lo decidido sobre la conversación: enviar la respuesta o traspasar con su motivo. */
const apply = async (deps: BotDeps, tenantId: string, conversationId: string, decision: BotDecision): Promise<void> => {
  if (decision.kind === 'reply') {
    await deps.conversations.reply(tenantId, conversationId, { text: decision.text, sources: decision.sources, confidence: decision.confidence, unanswered: 0 });
  } else if (decision.kind === 'fallback') {
    await deps.conversations.reply(tenantId, conversationId, { text: decision.text, sources: [], confidence: null, unanswered: decision.unanswered });
  } else {
    await deps.conversations.handoff(tenantId, conversationId, {
      reason: decision.reason,
      deferred: decision.deferred,
      callbackOffered: decision.callbackOffered,
      text: decision.text,
      notice: null,
    });
  }
};

/** Pasa la conversación a una persona sin responderle al cliente: el bot en pausa o sin modelo nunca promete nada. */
const divert = (deps: BotDeps, tenantId: string, conversationId: string, reason: 'bot_paused' | 'ai_unavailable'): Promise<void> =>
  deps.conversations.handoff(tenantId, conversationId, { reason, deferred: false, callbackOffered: false, text: null, notice: reason === 'bot_paused' ? 'bot_paused' : null });

/** Un turno: lee la conversación, decide y aplica. Cualquier fallo (modelo, cupo, plan o un error propio) traspasa a una persona. */
const answerOnce = async (deps: BotDeps, tenantId: string, conversationId: string): Promise<void> => {
  const context = await deps.conversations.load(tenantId, conversationId);
  if (!context || context.status !== 'bot_active' || !context.lastIsCustomer) return;

  const mode = await botMode(deps, tenantId);
  if (mode !== 'active') {
    await divert(deps, tenantId, conversationId, mode === 'paused' ? 'bot_paused' : 'ai_unavailable');
    await deps.conversations.markSeen(tenantId, conversationId, context.inboundSeq);
    return;
  }
  try {
    // Un contacto que escribe sin parar no agota el cupo de IA del negocio: pasa a una persona (lanza 429, que cae al catch).
    await deps.turnLimiter.hit(tenantId, conversationId);
    const config = await publishedConfig(deps, tenantId);
    const now = deps.clock.now();
    const decision = await decideBotReply(engineOf(deps), {
      tenantId,
      config,
      businessName: (await deps.business.nameOf(tenantId)) ?? '',
      botOpen: isBotOpenAt(config, now),
      teamOpen: isTeamOpenAt(config, context.channel, now),
      history: context.history,
      unansweredBefore: context.unanswered,
    });
    await apply(deps, tenantId, conversationId, decision);
  } catch {
    // El mensaje del cliente ya está guardado: si el modelo, el cupo o el plan fallan, una persona lo atiende.
    await divert(deps, tenantId, conversationId, 'ai_unavailable');
  }
  await deps.conversations.markSeen(tenantId, conversationId, context.inboundSeq);
};

/**
 * Responde lo que el cliente acaba de escribir si la conversación sigue con el bot. Un solo bot por conversación a la vez; si llegan más
 * mensajes mientras responde, los atiende en la vuelta siguiente. No lanza: un fallo deja la conversación en manos de una persona.
 */
export const runBotForConversation = async (deps: BotDeps, tenantId: string, conversationId: string): Promise<void> => {
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    if (!(await deps.conversations.claim(tenantId, conversationId))) return;
    try {
      await answerOnce(deps, tenantId, conversationId);
    } finally {
      await deps.conversations.release(tenantId, conversationId);
    }
    // Si el cliente escribió otra vez durante el turno (y su aviso se perdió por el candado), se vuelve a mirar.
    const next = await deps.conversations.load(tenantId, conversationId);
    if (!next || next.status !== 'bot_active' || !next.lastIsCustomer) return;
  }
};
