import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { ControlGuardFactory, JsonResponse, RouteKit } from '../../../http/contract/routeKit.js';
import { validationFailed } from '../../../shared/errors.js';
import { parseIfMatch } from '../application/concurrency.js';
import {
  createBanner,
  createPromotion,
  getLandingContent,
  getPricing,
  listBanners,
  listPromotions,
  setPricing,
  updateBanner,
  updatePromotion,
  type CpCommercialDeps,
} from '../application/commercialUseCases.js';
import { requireCp } from '../application/guard.js';
import { requireIdempotencyKey, runIdempotent, type IdempotencyDeps } from '../application/idempotency.js';
import type { RequestOrigin } from '../application/tenantUseCases.js';

export type CpCommercialRouteDeps = CpCommercialDeps & IdempotencyDeps;

const parse = <T extends z.ZodType>(schema: T, value: unknown): z.infer<T> => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
  }
  return parsed.data;
};

const planId = z.enum(['plan_pro', 'plan_business']);
const price = z.number().int().min(0).max(10_000_000);
const pricingBody = z.object({
  plans: z.array(z.object({ planId, launchPriceCopMonth: price, regularPriceCopMonth: price })).length(2),
  launchMonths: z.number().int().min(0).max(12),
  annualDiscountPercent: z.number().int().min(0).max(50),
  reason: z.string().max(1000),
});
const promotionBody = z.object({
  name: z.string().max(200),
  percentOff: z.number().int().min(1).max(90),
  planIds: z.array(planId).min(1).max(2),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  active: z.boolean(),
  reason: z.string().max(1000),
});
const bannerBody = z.object({
  placement: z.enum(['top_bar', 'pricing']),
  message: z.string().max(400),
  linkLabel: z.string().max(200).nullish(),
  linkUrl: z.string().max(600).nullish(),
  tone: z.enum(['info', 'promo', 'warning']),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().nullish(),
  active: z.boolean(),
});
const idParam = z.object({ id: z.string().min(1).max(64) });

const noStore = (reply: FastifyReply): void => {
  reply.header('cache-control', 'private, no-store');
};

/**
 * Precios, promociones y avisos de la página de inicio. Mismas reglas que el resto del Control Plane (guard del contrato,
 * Zod, `Idempotency-Key` y `If-Match`), más una lectura PÚBLICA de lo vigente para la landing.
 */
export const registerCommercialRoutes = (
  app: FastifyInstance,
  kit: RouteKit,
  guardFor: ControlGuardFactory,
  deps: CpCommercialRouteDeps,
  originOf: (request: FastifyRequest) => RequestOrigin,
): void => {
  const idempotent = async (request: FastifyRequest, reply: FastifyReply, operation: string, payload: unknown, run: () => Promise<{ statusCode: number; body: unknown }>) => {
    const actor = requireCp(request);
    const key = requireIdempotencyKey(request.headers['idempotency-key']);
    const result = await runIdempotent(deps, { accountId: actor.account.id, operation, key, payload }, run);
    reply.header('cache-control', 'no-store');
    return reply.code(result.statusCode).send(result.body);
  };

  kit.defineControl(app, 'cpPricingGet', guardFor, async (_request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpPricingGet', 200> = await getPricing(deps);
    reply.header('etag', `"${body.version}"`);
    return body;
  });

  kit.defineControl(app, 'cpPricingSet', guardFor, async (request, reply) => {
    const input = parse(pricingBody, request.body);
    const expected = parseIfMatch(request.headers['if-match']);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpPricingSet', { expected, ...input }, async () => {
      const body: JsonResponse<'cpPricingSet', 200> = await setPricing(deps, actor, expected, input, origin);
      return { statusCode: 200, body };
    });
  });

  kit.defineControl(app, 'cpPromotionsList', guardFor, async (_request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpPromotionsList', 200> = { items: await listPromotions(deps) };
    return body;
  });

  kit.defineControl(app, 'cpPromotionCreate', guardFor, async (request, reply) => {
    const input = parse(promotionBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpPromotionCreate', input, async () => {
      const body: JsonResponse<'cpPromotionCreate', 201> = await createPromotion(deps, actor, input, origin);
      return { statusCode: 201, body };
    });
  });

  kit.defineControl(app, 'cpPromotionUpdate', guardFor, async (request, reply) => {
    const { promotionId } = parse(z.object({ promotionId: z.string().min(1).max(64) }), request.params);
    const input = parse(promotionBody, request.body);
    const expected = parseIfMatch(request.headers['if-match']);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpPromotionUpdate', { promotionId, expected, ...input }, async () => {
      const body: JsonResponse<'cpPromotionUpdate', 200> = await updatePromotion(deps, actor, promotionId, expected, input, origin);
      return { statusCode: 200, body };
    });
  });

  kit.defineControl(app, 'cpBannersList', guardFor, async (_request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpBannersList', 200> = { items: await listBanners(deps) };
    return body;
  });

  const bannerInput = (body: z.infer<typeof bannerBody>) => ({
    placement: body.placement,
    message: body.message,
    linkLabel: body.linkLabel ?? null,
    linkUrl: body.linkUrl ?? null,
    tone: body.tone,
    startsAt: body.startsAt,
    endsAt: body.endsAt ?? null,
    active: body.active,
  });

  kit.defineControl(app, 'cpBannerCreate', guardFor, async (request, reply) => {
    const input = bannerInput(parse(bannerBody, request.body));
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpBannerCreate', input, async () => {
      const body: JsonResponse<'cpBannerCreate', 201> = await createBanner(deps, actor, input, origin);
      return { statusCode: 201, body };
    });
  });

  kit.defineControl(app, 'cpBannerUpdate', guardFor, async (request, reply) => {
    const { bannerId } = parse(z.object({ bannerId: idParam.shape.id }), request.params);
    const input = bannerInput(parse(bannerBody, request.body));
    const expected = parseIfMatch(request.headers['if-match']);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpBannerUpdate', { bannerId, expected, ...input }, async () => {
      const body: JsonResponse<'cpBannerUpdate', 200> = await updateBanner(deps, actor, bannerId, expected, input, origin);
      return { statusCode: 200, body };
    });
  });

  // Pública: lo vigente para la landing. Se puede cachear 60 s; no lleva datos internos.
  kit.define(app, 'getLandingContent', async (_request, reply) => {
    reply.header('cache-control', 'public, max-age=60');
    const body: JsonResponse<'getLandingContent', 200> = await getLandingContent(deps);
    return body;
  });
};
