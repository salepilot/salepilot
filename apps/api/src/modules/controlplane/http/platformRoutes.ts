import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { ControlGuardFactory, JsonResponse, RouteKit } from '../../../http/contract/routeKit.js';
import { validationFailed } from '../../../shared/errors.js';
import { parseIfMatch } from '../application/concurrency.js';
import { requireCp } from '../application/guard.js';
import { requireIdempotencyKey, runIdempotent, type IdempotencyDeps } from '../application/idempotency.js';
import {
  attendPrivacy,
  createAbuseBlock,
  createPrivacy,
  createSupport,
  getAbuse,
  getOps,
  getPlans,
  getTenantOverview,
  listPrivacy,
  listSupport,
  releaseAbuseBlock,
  runJob,
  setPlans,
  updateSupport,
  type CpPlatformDeps,
} from '../application/platformUseCases.js';
import type { RequestOrigin } from '../application/tenantUseCases.js';

export type CpPlatformRouteDeps = CpPlatformDeps & IdempotencyDeps;

const parse = <T extends z.ZodType>(schema: T, value: unknown): z.infer<T> => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
  }
  return parsed.data;
};

const planKey = z.enum(['plan_free', 'plan_pro', 'plan_business']);
const plansBody = z.object({
  plans: z
    .array(z.object({ planId: planKey, limits: z.record(z.string().max(64), z.number().int().min(0).max(1_000_000_000)), features: z.record(z.string().max(64), z.boolean()) }))
    .length(3),
  reason: z.string().max(1000),
  acknowledgeImpact: z.boolean().optional(),
});
const reasonBody = z.object({ reason: z.string().max(1000) });
const idParam = z.object({ id: z.string().min(1).max(64) });
const tenantParam = z.object({ tenantId: z.string().min(1).max(64) });
const privacyQuery = z.object({ status: z.enum(['pending', 'done', 'rejected']).optional(), tenantId: z.string().min(1).max(64).optional() });
const privacyBody = z.object({
  tenantId: z.string().min(1).max(64),
  kind: z.enum(['erasure', 'export']),
  channel: z.enum(['email', 'support', 'panel']),
  reference: z.string().max(300),
  receivedAt: z.coerce.date().optional(),
});
const attendBody = z.object({ outcome: z.enum(['done', 'rejected']), evidence: z.string().max(1000) });
const supportStatus = z.enum(['open', 'in_progress', 'waiting', 'resolved']);
const supportBody = z.object({
  tenantId: z.string().min(1).max(64).nullish(),
  kind: z.enum(['petition', 'complaint', 'claim', 'suggestion', 'support']),
  subject: z.string().max(300),
  summary: z.string().max(3000),
  priority: z.enum(['low', 'normal', 'high']),
});
const supportUpdateBody = z.object({ status: supportStatus, assignToMe: z.boolean().optional(), resolution: z.string().max(1000).optional() });
const blockBody = z.object({ subjectId: z.string().regex(/^[a-f0-9]{24}$/), minutes: z.number().int().min(1).max(100_000), reason: z.string().max(1000) });

const noStore = (reply: FastifyReply): void => {
  reply.header('cache-control', 'private, no-store');
};

/**
 * Administración de la plataforma: planes, operación, ficha ampliada, privacidad, soporte y abuso. Mismas reglas del resto del
 * Control Plane: guard del contrato, Zod en el borde, `Idempotency-Key` en cada mutación y `If-Match` donde se edita en paralelo.
 */
export const registerPlatformRoutes = (
  app: FastifyInstance,
  kit: RouteKit,
  guardFor: ControlGuardFactory,
  deps: CpPlatformRouteDeps,
  originOf: (request: FastifyRequest) => RequestOrigin,
): void => {
  const idempotent = async (request: FastifyRequest, reply: FastifyReply, operation: string, payload: unknown, statusCode: number, run: () => Promise<unknown>) => {
    const actor = requireCp(request);
    const key = requireIdempotencyKey(request.headers['idempotency-key']);
    const result = await runIdempotent(deps, { accountId: actor.account.id, operation, key, payload }, async () => ({ statusCode, body: await run() }));
    reply.header('cache-control', 'no-store');
    return reply.code(result.statusCode).send(result.body);
  };

  kit.defineControl(app, 'cpPlansGet', guardFor, async (request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpPlansGet', 200> = await getPlans(deps, requireCp(request));
    reply.header('etag', `"${body.version}"`);
    return body;
  });

  kit.defineControl(app, 'cpPlansSet', guardFor, async (request, reply) => {
    const input = parse(plansBody, request.body);
    const expected = parseIfMatch(request.headers['if-match']);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpPlansSet', { expected, ...input }, 200, () => setPlans(deps, actor, expected, input, origin));
  });

  kit.defineControl(app, 'cpOpsOverview', guardFor, async (request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpOpsOverview', 200> = await getOps(deps, requireCp(request));
    return body;
  });

  kit.defineControl(app, 'cpOpsJobRun', guardFor, async (request, reply) => {
    const { name } = parse(z.object({ name: z.string().regex(/^[a-z0-9-]{1,64}$/) }), request.params);
    const { reason } = parse(reasonBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpOpsJobRun', { name, reason }, 200, () => runJob(deps, actor, name, reason, origin));
  });

  kit.defineControl(app, 'cpTenantOverview', guardFor, async (request, reply) => {
    const { tenantId } = parse(tenantParam, request.params);
    noStore(reply);
    const body: JsonResponse<'cpTenantOverview', 200> = await getTenantOverview(deps, requireCp(request), tenantId);
    return body;
  });

  kit.defineControl(app, 'cpPrivacyList', guardFor, async (request, reply) => {
    const query = parse(privacyQuery, request.query);
    noStore(reply);
    const body: JsonResponse<'cpPrivacyList', 200> = { items: await listPrivacy(deps, requireCp(request), { status: query.status ?? null, tenantId: query.tenantId ?? null }) };
    return body;
  });

  kit.defineControl(app, 'cpPrivacyCreate', guardFor, async (request, reply) => {
    const input = parse(privacyBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpPrivacyCreate', input, 201, () => createPrivacy(deps, actor, input, origin));
  });

  kit.defineControl(app, 'cpPrivacyAttend', guardFor, async (request, reply) => {
    const { id } = parse(idParam, request.params);
    const input = parse(attendBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpPrivacyAttend', { id, ...input }, 200, () => attendPrivacy(deps, actor, id, input, origin));
  });

  kit.defineControl(app, 'cpSupportList', guardFor, async (request, reply) => {
    const query = parse(z.object({ status: supportStatus.optional() }), request.query);
    noStore(reply);
    const body: JsonResponse<'cpSupportList', 200> = { items: await listSupport(deps, requireCp(request), query.status ?? null) };
    return body;
  });

  kit.defineControl(app, 'cpSupportCreate', guardFor, async (request, reply) => {
    const input = parse(supportBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpSupportCreate', input, 201, () => createSupport(deps, actor, input, origin));
  });

  kit.defineControl(app, 'cpSupportUpdate', guardFor, async (request, reply) => {
    const { id } = parse(idParam, request.params);
    const input = parse(supportUpdateBody, request.body);
    const expected = parseIfMatch(request.headers['if-match']);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpSupportUpdate', { id, expected, ...input }, 200, () => updateSupport(deps, actor, id, expected, input, origin));
  });

  kit.defineControl(app, 'cpAbuseOverview', guardFor, async (request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpAbuseOverview', 200> = await getAbuse(deps, requireCp(request));
    return body;
  });

  kit.defineControl(app, 'cpAbuseBlockCreate', guardFor, async (request, reply) => {
    const input = parse(blockBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpAbuseBlockCreate', input, 201, () => createAbuseBlock(deps, actor, input, origin));
  });

  kit.defineControl(app, 'cpAbuseBlockRelease', guardFor, async (request, reply) => {
    const { id } = parse(idParam, request.params);
    const { reason } = parse(reasonBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpAbuseBlockRelease', { id, reason }, 200, () => releaseAbuseBlock(deps, actor, id, reason, origin));
  });
};
