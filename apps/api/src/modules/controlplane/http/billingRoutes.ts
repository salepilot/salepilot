import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { ControlGuardFactory, JsonResponse, RouteKit } from '../../../http/contract/routeKit.js';
import { validationFailed } from '../../../shared/errors.js';
import { extendTenantTrial, getTenantBilling, grantTenantQuota, revokeTenantQuota, setTenantPlan, type CpBillingDeps } from '../application/billingUseCases.js';
import { requireCp } from '../application/guard.js';
import { requireIdempotencyKey, runIdempotent, type IdempotencyDeps } from '../application/idempotency.js';
import type { RequestOrigin } from '../application/tenantUseCases.js';

export type CpBillingRouteDeps = CpBillingDeps & IdempotencyDeps;

const parse = <T extends z.ZodType>(schema: T, value: unknown): z.infer<T> => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
  }
  return parsed.data;
};

const tenantParam = z.object({ tenantId: z.string().min(1).max(64) });
const reason = z.string().max(1000);
const LIMIT_KEYS = ['messages_month', 'channels', 'seats', 'connectors', 'ai_tokens', 'import_rows_per_job', 'bookings_month', 'booking.professionals'] as const;

/** Facturación por negocio: lectura con `billing:read`; cambios con `billing:write` (solo SUPER_ADMIN), motivo e `Idempotency-Key`. */
export const registerBillingRoutes = (
  app: FastifyInstance,
  kit: RouteKit,
  guardFor: ControlGuardFactory,
  deps: CpBillingRouteDeps,
  originOf: (request: FastifyRequest) => RequestOrigin,
): void => {
  const idempotent = async (request: FastifyRequest, reply: FastifyReply, operation: string, payload: unknown, statusCode: number, run: () => Promise<unknown>) => {
    const actor = requireCp(request);
    const key = requireIdempotencyKey(request.headers['idempotency-key']);
    const result = await runIdempotent(deps, { accountId: actor.account.id, operation, key, payload }, async () => ({ statusCode, body: await run() }));
    reply.header('cache-control', 'no-store');
    return reply.code(result.statusCode).send(result.body);
  };

  kit.defineControl(app, 'cpTenantBillingGet', guardFor, async (request, reply) => {
    const { tenantId } = parse(tenantParam, request.params);
    reply.header('cache-control', 'private, no-store');
    const body: JsonResponse<'cpTenantBillingGet', 200> = await getTenantBilling(deps, requireCp(request), tenantId);
    return body;
  });

  kit.defineControl(app, 'cpTenantTrialExtend', guardFor, async (request, reply) => {
    const { tenantId } = parse(tenantParam, request.params);
    const input = parse(z.object({ days: z.number().int().min(1).max(14), reason }), request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpTenantTrialExtend', { tenantId, ...input }, 200, () => extendTenantTrial(deps, actor, tenantId, input, origin));
  });

  kit.defineControl(app, 'cpTenantPlanSet', guardFor, async (request, reply) => {
    const { tenantId } = parse(tenantParam, request.params);
    const input = parse(z.object({ plan: z.enum(['pro', 'business']), periodDays: z.number().int().min(1).max(365), reason }), request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpTenantPlanSet', { tenantId, ...input }, 200, () => setTenantPlan(deps, actor, tenantId, input, origin));
  });

  kit.defineControl(app, 'cpTenantQuotaGrantCreate', guardFor, async (request, reply) => {
    const { tenantId } = parse(tenantParam, request.params);
    const input = parse(z.object({ limitKey: z.enum(LIMIT_KEYS), extra: z.number().int().min(1), expiresAt: z.coerce.date(), reason }), request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpTenantQuotaGrantCreate', { tenantId, ...input }, 201, () => grantTenantQuota(deps, actor, tenantId, input, origin));
  });

  kit.defineControl(app, 'cpTenantQuotaGrantRevoke', guardFor, async (request, reply) => {
    const { tenantId, grantId } = parse(z.object({ tenantId: z.string().min(1).max(64), grantId: z.string().min(1).max(64) }), request.params);
    const { reason: why } = parse(z.object({ reason }), request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpTenantQuotaGrantRevoke', { tenantId, grantId, why }, 200, () => revokeTenantQuota(deps, actor, tenantId, grantId, why, origin));
  });
};
