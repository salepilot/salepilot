import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { AppError, ERROR_CODES, unauthenticated } from '../../../shared/errors.js';
import { answerChallenge, handleMetaEvent, type MetaWebhookDeps } from '../application/metaWebhook.js';
import { completeConnect, createConnectSession, deleteChannel, listChannels, updateChannel, type ChannelDeps } from '../application/useCases.js';
import { CONNECT_SESSION_TTL_MINUTES, WEBHOOK_BODY_LIMIT_BYTES } from '../domain/rules.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const listQuery = z.object({ cursor: z.string().max(500).optional(), limit: z.coerce.number().int().min(1).max(100).optional() });
const callbackQuery = z.object({ code: z.string().max(2000).optional(), state: z.string().max(200).optional(), error: z.string().max(200).optional() });
const challengeQuery = z.object({
  'hub.mode': z.string().max(50).optional(),
  'hub.verify_token': z.string().max(500).optional(),
  'hub.challenge': z.string().max(500).optional(),
});

/** Con HTTPS lleva el prefijo `__Host-` (exige `Secure`, `Path=/` y sin `Domain`); en local sobre http no puede. */
const connectCookieName = (secure: boolean): string => (secure ? '__Host-channel_connect' : 'channel_connect');

export interface ChannelRoutesOptions {
  cookieSecure: boolean;
  /** Dirección del panel (sin barra final): el retorno de Meta vuelve a `/channels`. */
  panelBaseUrl: string;
}

/**
 * Canales del panel (negocio y persona salen del token) y el webhook de Meta. El webhook vive fuera de `/api/v1`, como el de
 * pagos (`/webhooks/canales/meta`): es la dirección que se pega en la app de Meta; se autentica con la firma del evento.
 */
export const createChannelRoutes =
  (deps: ChannelDeps, webhook: MetaWebhookDeps, options: ChannelRoutesOptions): RouteModule =>
  (app, kit) => {
    const actorOf = (auth: { tenantId: string; userId: string } | null): { tenantId: string; userId: string } => {
      if (!auth) throw unauthenticated();
      return { tenantId: auth.tenantId, userId: auth.userId };
    };

    kit.define(app, 'listChannels', async (request) => {
      const body: JsonResponse<'listChannels', 200> = await listChannels(deps, actorOf(request.auth).tenantId, listQuery.parse(request.query));
      return body;
    });

    kit.define(app, 'createChannelConnectSession', async (request, reply) => {
      const { authorizationUrl, binding } = await createConnectSession(deps, actorOf(request.auth), request.body);
      // `Lax`: debe viajar cuando Meta devuelve el navegador con una navegación normal.
      reply.setCookie(connectCookieName(options.cookieSecure), binding, {
        httpOnly: true,
        secure: options.cookieSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: CONNECT_SESSION_TTL_MINUTES * 60,
      });
      const body: JsonResponse<'createChannelConnectSession', 201> = { authorizationUrl };
      return reply.code(201).send(body);
    });

    // Público: se autentica con el `state`. Todo termina en una redirección con un código cerrado, nunca con un cuerpo.
    kit.define(app, 'completeChannelConnect', async (request, reply) => {
      const query = callbackQuery.parse(request.query);
      let location: string;
      try {
        const binding = request.cookies[connectCookieName(options.cookieSecure)];
        const outcome = await completeConnect(deps, { code: query.code, state: query.state, providerError: query.error, binding });
        location = outcome.kind === 'connected' ? `connected=${encodeURIComponent(outcome.channelId)}` : `error=${outcome.code}`;
      } catch {
        request.log.warn('El retorno de un canal no se pudo completar.');
        location = 'error=provider_unavailable';
      }
      reply.header('cache-control', 'no-store');
      reply.clearCookie(connectCookieName(options.cookieSecure), { path: '/', secure: options.cookieSecure });
      return reply.redirect(`${options.panelBaseUrl}/channels?${location}`, 302);
    });

    kit.define(app, 'updateChannel', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateChannel', 200> = await updateChannel(deps, actorOf(request.auth), id, request.body);
      return body;
    });

    kit.define(app, 'deleteChannel', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      await deleteChannel(deps, actorOf(request.auth), id);
      return reply.code(204).send();
    });

    // Webhook de Meta: contexto aparte para conservar el cuerpo crudo; la firma se verifica sobre lo que llegó.
    void app.register(async (scope) => {
      scope.addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit: WEBHOOK_BODY_LIMIT_BYTES }, (_request, body, done) => {
        done(null, body);
      });

      scope.get('/webhooks/canales/meta', async (request, reply) => {
        const query = challengeQuery.parse(request.query);
        const challenge = answerChallenge(webhook, { mode: query['hub.mode'], token: query['hub.verify_token'], challenge: query['hub.challenge'] });
        if (challenge === null) throw new AppError(403, ERROR_CODES.forbidden, 'No tienes permisos suficientes para realizar esta acción.');
        return reply.code(200).header('content-type', 'text/plain; charset=utf-8').send(challenge);
      });

      scope.post('/webhooks/canales/meta', async (request, reply) => {
        const raw: unknown = request.body;
        if (!Buffer.isBuffer(raw)) throw new AppError(400, ERROR_CODES.badRequest, 'El evento no se pudo procesar.');
        const header = request.headers['x-hub-signature-256'];
        const summary = await handleMetaEvent(webhook, raw, typeof header === 'string' ? header : undefined);
        // Solo conteos: nunca ids, teléfonos ni textos en el registro.
        request.log.info({ messages: summary.messages, statuses: summary.statuses, discarded: summary.discarded }, 'Evento de Meta procesado.');
        return reply.code(200).send({ received: true });
      });
    });
  };
