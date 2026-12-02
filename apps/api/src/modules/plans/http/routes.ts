import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { AppError, ERROR_CODES, unauthenticated, validationFailed } from '../../../shared/errors.js';
import {
  FEATURE_KEYS,
  PLAN_CATALOG,
  PLAN_IDS,
  bestPromotion,
  pricedPlan,
  priceCopYear,
  regularPriceCopYear,
  type Features,
  type PlanDefinition,
  type PriceBook,
} from '../domain/catalog.js';
import { changePlan, createCheckoutSession, handleBillingEvent, listInvoices, type BillingDeps } from '../application/billingService.js';
import {
  cancelSubscription,
  getEntitlementsView,
  getSubscriptionView,
  reactivateSubscription,
} from '../application/service.js';

const featureMap = (features: Features): Record<string, boolean> => {
  const map: Record<string, boolean> = {};
  for (const key of FEATURE_KEYS) {
    map[key] = features[key];
  }
  return map;
};

const toPlan = (base: PlanDefinition, book: PriceBook): JsonResponse<'listBillingPlans', 200>['items'][number] => {
  const plan = pricedPlan(base, book);
  const { terms } = book;
  const promotion = bestPromotion(plan, book);
  return {
  id: plan.id,
  name: plan.name,
  priceCopMonth: plan.launchPriceCopMonth,
  priceCopYear: priceCopYear(plan, terms),
  regularPriceCopMonth: plan.regularPriceCopMonth,
  regularPriceCopYear: regularPriceCopYear(plan, terms),
  launchMonths: plan.regularPriceCopMonth === plan.launchPriceCopMonth ? 0 : terms.launchMonths,
  annualDiscountPercent: plan.regularPriceCopMonth === 0 ? 0 : terms.annualDiscountPercent,
  promotion: promotion
    ? {
        id: promotion.id,
        name: promotion.name,
        percentOff: promotion.percentOff,
        endsAt: promotion.endsAt.toISOString(),
        priceCopMonth: Math.round(plan.launchPriceCopMonth * (1 - promotion.percentOff / 100)),
      }
    : null,
  trialDays: plan.trialDays,
  limits: {
    messages_month: plan.limits.messages_month,
    channels: plan.limits.channels,
    seats: plan.limits.seats,
    connectors: plan.limits.connectors,
    ai_tokens: plan.limits.ai_tokens,
    import_rows_per_job: plan.limits.import_rows_per_job,
  },
  features: featureMap(plan.features),
  };
};

/** Tope del cuerpo de un evento de Wompi. */
const WEBHOOK_BODY_LIMIT_BYTES = 64 * 1024;

export const createPlansRoutes =
  (deps: BillingDeps): RouteModule =>
  (app, kit) => {
    /** El negocio sale del token, nunca del cuerpo ni de la ruta. */
    const tenantOf = (auth: { tenantId: string } | null): string => {
      if (!auth) {
        throw unauthenticated();
      }
      return auth.tenantId;
    };

    kit.define(app, 'listBillingPlans', async () => {
      const book = await deps.prices.current(deps.clock.now());
      const body: JsonResponse<'listBillingPlans', 200> = {
        items: PLAN_IDS.map((id) => toPlan(PLAN_CATALOG[id], book)),
        nextCursor: null,
      };
      return body;
    });

    kit.define(app, 'getSubscriptionState', async (request) => {
      const body: JsonResponse<'getSubscriptionState', 200> = await getSubscriptionView(deps, tenantOf(request.auth));
      return body;
    });

    kit.define(app, 'getEntitlements', async (request) => {
      const view = await getEntitlementsView(deps, tenantOf(request.auth));
      const body: JsonResponse<'getEntitlements', 200> = {
        features: featureMap(view.features),
        limits: { ...view.limits },
        usage: { ...view.usage },
        usageResetsAt: view.usageResetsAt,
      };
      return body;
    });

    kit.define(app, 'getBillingUsage', async (request) => {
      // Aún no hay contadores diarios de consumo; el uso actual por métrica va en `getEntitlements`.
      tenantOf(request.auth);
      const body: JsonResponse<'getBillingUsage', 200> = { items: [], nextCursor: null };
      return body;
    });

    kit.define(app, 'listBillingInvoices', async (request) => {
      const body: JsonResponse<'listBillingInvoices', 200> = { items: await listInvoices(deps, tenantOf(request.auth)), nextCursor: null };
      return body;
    });

    kit.define(app, 'cancelSubscription', async (request) => {
      const cancelAtPeriodEnd = await cancelSubscription(deps, tenantOf(request.auth));
      const body: JsonResponse<'cancelSubscription', 200> = {
        message: 'La suscripción se cancelará al finalizar el periodo actual.',
        cancelAtPeriodEnd,
      };
      return body;
    });

    kit.define(app, 'reactivateSubscription', async (request) => {
      const cancelAtPeriodEnd = await reactivateSubscription(deps, tenantOf(request.auth));
      const body: JsonResponse<'reactivateSubscription', 200> = {
        message: 'Suscripción reactivada.',
        cancelAtPeriodEnd,
      };
      return body;
    });

    /** Clave de idempotencia del intento: el contrato la exige; aquí se acota su forma. */
    const keyOf = (header: string | string[] | undefined): string => {
      if (typeof header !== 'string' || header.length < 1 || header.length > 200) {
        throw validationFailed([{ field: 'Idempotency-Key', error: 'Envía una clave de idempotencia de 1 a 200 caracteres.' }]);
      }
      return header;
    };

    // Cobros con Wompi (cuenta de la plataforma): 503 mientras no estén conectadas las llaves; nada se simula.
    kit.define(app, 'createBillingCheckoutSession', async (request) => {
      const body: JsonResponse<'createBillingCheckoutSession', 200> = await createCheckoutSession(
        deps,
        tenantOf(request.auth),
        request.body,
        keyOf(request.headers['idempotency-key']),
      );
      return body;
    });
    kit.define(app, 'changeSubscriptionPlan', async (request) => {
      const body: JsonResponse<'changeSubscriptionPlan', 200> = await changePlan(deps, tenantOf(request.auth), request.body, keyOf(request.headers['idempotency-key']));
      return body;
    });

    // Webhook: contexto aparte para conservar el cuerpo crudo. La firma se verifica sobre lo que llegó, no sobre un objeto reescrito.
    // Sin sesión: se autentica con la firma del evento (secreto de eventos de la cuenta de la plataforma).
    void app.register(async (scope) => {
      scope.addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit: WEBHOOK_BODY_LIMIT_BYTES }, (_request, body, done) => {
        done(null, body);
      });
      scope.post('/webhooks/suscripciones', async (request, reply) => {
        const raw: unknown = request.body;
        if (!Buffer.isBuffer(raw)) throw new AppError(400, ERROR_CODES.badRequest, 'El evento no se pudo procesar.');
        const header = request.headers['x-event-checksum'];
        const result = await handleBillingEvent(deps, raw, typeof header === 'string' ? header : undefined, request.ip);
        return reply.code(200).send({ received: true, result });
      });
    });
  };
