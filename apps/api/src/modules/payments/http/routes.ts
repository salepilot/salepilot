import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { AppError, ERROR_CODES, unauthenticated } from '../../../shared/errors.js';
import {
  createOrderPaymentLink,
  disconnectPaymentProvider,
  handleWompiEvent,
  listOrderRefunds,
  listPaymentIncidents,
  requestIncidentRefund,
  requestOrderRefund,
  resolveOrderRefund,
  resolvePaymentIncident,
  saveWompiCredentials,
  verifyPaymentProvider,
  type PaymentDeps,
} from '../application/useCases.js';
import { PAYMENT_POLICY } from '../domain/rules.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const providerParams = z.object({ provider: z.enum(['wompi', 'mercadopago']) });
const tenantParams = z.object({ tenantId: z.string().min(1).max(200) });
const refundParams = z.object({ id: z.string().min(1).max(200), refundId: z.string().min(1).max(200) });
const incidentsQuery = z.object({
  status: z.enum(['open', 'refund_requested', 'resolved']).optional(),
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

/**
 * Pagos de la tienda: llaves y enlaces de cobro (panel, negocio del token) y el webhook de la pasarela. El webhook vive fuera
 * de `/api/v1` porque es la dirección que se pega en el panel de Wompi (`/webhooks/pagos/:tenantId`); no usa sesión: se
 * autentica con la firma del evento, calculada con el secreto de eventos de ese negocio.
 */
export const createPaymentRoutes =
  (deps: PaymentDeps): RouteModule =>
  (app, kit) => {
    kit.define(app, 'saveWompiCredentials', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'saveWompiCredentials', 200> = await saveWompiCredentials(deps, request.auth.tenantId, request.body);
      return body;
    });

    kit.define(app, 'verifyPaymentProvider', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { provider } = providerParams.parse(request.params);
      const body: JsonResponse<'verifyPaymentProvider', 200> = await verifyPaymentProvider(deps, request.auth.tenantId, provider);
      return body;
    });

    kit.define(app, 'disconnectPaymentProvider', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { provider } = providerParams.parse(request.params);
      const body: JsonResponse<'disconnectPaymentProvider', 200> = await disconnectPaymentProvider(deps, request.auth.tenantId, provider);
      return body;
    });

    // Mercado Pago (OAuth) queda fuera de B13: el contrato lo declara, pero no hay adaptador. Responde 503, no se simula.
    kit.define(app, 'createMercadoPagoConnectSession', async (request) => {
      if (!request.auth) throw unauthenticated();
      throw new AppError(503, ERROR_CODES.unavailable, 'Mercado Pago aún no está disponible.');
    });

    kit.define(app, 'createOrderPaymentLink', async (request, reply) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'createOrderPaymentLink', 201> = await createOrderPaymentLink(deps, request.auth.tenantId, id);
      return reply.code(201).send(body);
    });

    kit.define(app, 'requestOrderRefund', async (request, reply) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const key = request.headers['idempotency-key'];
      const body: JsonResponse<'requestOrderRefund', 202> = await requestOrderRefund(
        deps,
        { tenantId: request.auth.tenantId, userId: request.auth.userId },
        id,
        request.body,
        typeof key === 'string' ? key : undefined,
      );
      return reply.code(202).send(body);
    });

    kit.define(app, 'listOrderRefunds', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'listOrderRefunds', 200> = await listOrderRefunds(deps, request.auth.tenantId, id);
      return body;
    });

    kit.define(app, 'resolveOrderRefund', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id, refundId } = refundParams.parse(request.params);
      const body: JsonResponse<'resolveOrderRefund', 200> = await resolveOrderRefund(
        deps,
        { tenantId: request.auth.tenantId, userId: request.auth.userId },
        id,
        refundId,
        request.body.outcome,
      );
      return body;
    });

    kit.define(app, 'listPaymentIncidents', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'listPaymentIncidents', 200> = await listPaymentIncidents(deps, request.auth.tenantId, incidentsQuery.parse(request.query));
      return body;
    });

    kit.define(app, 'requestPaymentIncidentRefund', async (request, reply) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'requestPaymentIncidentRefund', 202> = await requestIncidentRefund(deps, { tenantId: request.auth.tenantId, userId: request.auth.userId }, id);
      return reply.code(202).send(body);
    });

    kit.define(app, 'resolvePaymentIncident', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'resolvePaymentIncident', 200> = await resolvePaymentIncident(deps, request.auth.tenantId, id);
      return body;
    });

    // Webhook: contexto aparte para conservar el cuerpo crudo. La firma se verifica sobre lo que llegó, no sobre un objeto reescrito.
    void app.register(async (scope) => {
      scope.addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit: PAYMENT_POLICY.webhookBodyLimitBytes }, (_request, body, done) => {
        done(null, body);
      });
      scope.post('/webhooks/pagos/:tenantId', async (request, reply) => {
        const { tenantId } = tenantParams.parse(request.params);
        const raw: unknown = request.body;
        if (!Buffer.isBuffer(raw)) throw new AppError(400, ERROR_CODES.badRequest, 'El evento no se pudo procesar.');
        const header = request.headers['x-event-checksum'];
        const result = await handleWompiEvent(deps, tenantId, raw, typeof header === 'string' ? header : undefined, request.ip);
        return reply.code(200).send({ received: true, result });
      });
    });
  };
