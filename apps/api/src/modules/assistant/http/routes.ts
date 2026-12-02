import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { storeUnavailable } from '../../../shared/errors.js';
import { enforceRateLimit } from '../../../shared/rateLimit/rateLimiter.js';
import {
  ASSISTANT_LIMITS,
  assistantShop,
  blocksOf,
  conversationToken,
  isConversationToken,
  requestHandoff,
  sendMessage,
  type AssistantBlock,
  type AssistantReplyMessage,
  type AssistantDeps,
} from '../application/useCases.js';

/** PROPUESTA (ajustable): latido y vida máxima del flujo en vivo, como el del panel. */
const HEARTBEAT_MS = 25_000;
export const ASSISTANT_MAX_STREAM_MS = 15 * 60_000;

const idParams = z.object({ id: z.string().min(1).max(200) });
const tokenQuery = z.object({ conversationToken: z.string().min(1).max(200) });

const cookieName = (conversationId: string): string => `assistant_${conversationId}`;
const replyFrame = (block: AssistantBlock): string => `data: ${JSON.stringify(block)}\n\n`;
/** Los bloques del flujo en vivo llevan el id del mensaje: con él el cliente reabre con `Last-Event-ID` sin perder nada. */
const frame = (block: AssistantBlock, id: string): string => `id: ${id}\n${replyFrame(block)}`;
const lastEventId = (header: unknown): string | null => {
  const value = Array.isArray(header) ? header[0] : header;
  return typeof value === 'string' && value.length > 0 && value.length <= 200 ? value : null;
};
const SSE_HEADERS = { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } as const;

/**
 * Asesor de la tienda (público). El negocio sale del host. Quien abre una conversación recibe una cookie `httpOnly` que
 * le permite continuarla, y el mismo valor en `X-Conversation-Token` para el flujo en vivo.
 */
export const createAssistantRoutes =
  (deps: AssistantDeps, options: { cookieSecure: boolean; maxStreamMs?: number }): RouteModule =>
  (app, kit) => {
    const maxStreamMs = options.maxStreamMs ?? ASSISTANT_MAX_STREAM_MS;
    const streams = new Set<() => void>();
    app.addHook('preClose', async () => {
      for (const end of [...streams]) end();
    });

    const grant = (reply: FastifyReply, conversationId: string): void => {
      const token = conversationToken(deps, conversationId);
      reply.setCookie(cookieName(conversationId), token, {
        httpOnly: true,
        secure: options.cookieSecure,
        sameSite: 'lax',
        path: `${kit.prefix}/store/assistant`,
        maxAge: ASSISTANT_LIMITS.sessionHours * 3600,
      });
      reply.header('x-conversation-id', conversationId).header('x-conversation-token', token);
    };

    kit.define(app, 'sendAssistantMessage', async (request, reply) => {
      const { conversationId, blocks, replyIds } = await sendMessage(
        deps,
        request.host,
        request.ip,
        request.body,
        (id) => request.cookies[cookieName(id)],
      );
      grant(reply, conversationId);
      // Ids de lo que esta respuesta ya entrega: el cliente no lo repite si también llega por el flujo en vivo.
      reply.header('x-reply-ids', replyIds.join(','));
      return reply.headers(SSE_HEADERS).send(`${blocks.map(replyFrame).join('')}data: [DONE]\n\n`);
    });

    kit.define(app, 'requestAssistantHandoff', async (request) => {
      const body: JsonResponse<'requestAssistantHandoff', 200> = await requestHandoff(
        deps,
        request.host,
        request.ip,
        request.body,
        request.cookies[cookieName(request.body.conversationId)],
      );
      return body;
    });

    kit.define(app, 'listenAssistantEvents', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      const { conversationToken: token } = tokenQuery.parse(request.query);
      const tenantId = await assistantShop(deps, request.host);
      await enforceRateLimit(deps.limiter, ASSISTANT_LIMITS.streamsPerIp, request.ip);
      if (!isConversationToken(deps, id, token) || !(await deps.conversations.find(tenantId, id))) throw storeUnavailable();
      const inherited = reply.getHeaders();
      reply.hijack();
      const raw = reply.raw;
      // Al tomar el control de la respuesta, los hooks de salida ya no corren: se conservan los encabezados puestos.
      for (const [name, value] of Object.entries(inherited)) {
        if (value !== undefined) raw.setHeader(name, value);
      }
      raw.writeHead(200, { ...SSE_HEADERS, connection: 'keep-alive', 'x-request-id': request.id });
      raw.write(': conectado\n\n');
      const sent = new Set<string>();
      // Solo lo que responde el bot o el equipo: ni avisos internos ni lo que escribió la propia persona.
      const deliver = (message: AssistantReplyMessage | null): void => {
        if (!message || (message.author !== 'bot' && message.author !== 'agent') || sent.has(message.id)) return;
        sent.add(message.id);
        for (const block of blocksOf([message])) raw.write(frame(block, message.id));
      };
      const unsubscribe = deps.live.subscribe(tenantId, (event) => {
        if (event.conversationId !== id) return;
        deps.conversations
          .message(tenantId, id, event.messageId)
          .then(deliver)
          .catch((error: unknown) => request.log.error({ err: error }, 'assistant_stream_failed'));
      });
      // Reapertura tras un cierre limpio: lo publicado mientras no hubo conexión se entrega primero.
      const resumeAfter = lastEventId(request.headers['last-event-id']);
      if (resumeAfter !== null) {
        deps.conversations
          .repliesAfter(tenantId, id, resumeAfter)
          .then((missed) => missed.forEach(deliver))
          .catch((error: unknown) => request.log.error({ err: error }, 'assistant_stream_failed'));
      }
      const beat = setInterval(() => raw.write(': latido\n\n'), HEARTBEAT_MS);
      const close = (): void => {
        clearInterval(beat);
        clearTimeout(expiry);
        unsubscribe();
        streams.delete(end);
      };
      const end = (): void => {
        close();
        raw.end();
      };
      const expiry = setTimeout(end, maxStreamMs);
      streams.add(end);
      raw.on('close', close);
      request.raw.on('close', close);
      return reply;
    });
  };
