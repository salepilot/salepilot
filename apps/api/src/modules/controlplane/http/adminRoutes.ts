import { impersonationModeSchema, type ImpersonationMode } from '@salepilot/auth-rbac';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { ControlGuardFactory, JsonResponse, RouteKit } from '../../../http/contract/routeKit.js';
import { validationFailed } from '../../../shared/errors.js';
import type { FastifyInstance } from 'fastify';
import { parseIfMatch } from '../application/concurrency.js';
import { requireCp } from '../application/guard.js';
import { activeDesign, getDraft, listVersions, publishDraft, putDraft, rollbackDesign, type CpDesignDeps } from '../application/designUseCases.js';
import { listFlags, setFlag, type CpFlagDeps } from '../application/flagUseCases.js';
import {
  createHandoff,
  currentImpersonation,
  endImpersonation,
  exchangeHandoff,
  issueImpersonationToken,
  startImpersonation,
  type CpImpersonationDeps,
} from '../application/impersonationUseCases.js';
import { requireIdempotencyKey, runIdempotent, type IdempotencyDeps } from '../application/idempotency.js';
import { getScenarios, sandboxHealth, setScenarios, type CpSandboxDeps } from '../application/sandboxUseCases.js';
import { forceSandboxState, labelSandboxTenant, listSandboxTenants, resetSandboxTenant } from '../application/sandboxTenantUseCases.js';
import { SANDBOX_STATES } from '../domain/sandbox.js';
import type { RequestOrigin } from '../application/tenantUseCases.js';
import { changeUserRole, getUser, inviteUser, listUsers, resetUserAccess, type CpUserDeps } from '../application/userUseCases.js';
import { FLAG_POLICY } from '../domain/flags.js';
import { CP_USERS_POLICY } from '../domain/users.js';

export type CpAdminDeps = CpUserDeps & CpImpersonationDeps & CpFlagDeps & CpSandboxDeps & CpDesignDeps & IdempotencyDeps;

const failOn = (error: z.ZodError): never => {
  throw validationFailed(error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
};

const parse = <T extends z.ZodType>(schema: T, value: unknown): z.infer<T> => {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : failOn(parsed.error);
};

const idParam = z.object({ userId: z.string().min(1).max(64) });
const tenantRoleSchema = z.enum(['owner', 'admin', 'agent', 'viewer']);
const usersQuery = z.object({
  q: z
    .string()
    .max(CP_USERS_POLICY.maxSearchLength)
    .transform((value) => value.trim())
    .optional(),
  tenantId: z.string().min(1).max(64).optional(),
  status: z.enum(['active', 'invited', 'suspended']).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(CP_USERS_POLICY.maxPageSize).default(CP_USERS_POLICY.defaultPageSize),
});
const roleChangeBody = z.object({ tenantId: z.string().min(1).max(64), role: tenantRoleSchema, reason: z.string().max(1000) });
const inviteBody = z.object({ tenantId: z.string().min(1).max(64), email: z.string().email().max(254), role: tenantRoleSchema });
const reasonBody = z.object({ reason: z.string().max(1000) });
const impersonationBody = z.object({
  userId: z.string().min(1).max(64),
  tenantId: z.string().min(1).max(64),
  reason: z.string().max(1000),
  mode: impersonationModeSchema.default('read_only'),
});
const exchangeBody = z.object({ code: z.string().min(16).max(128) });
const flagKeyParam = z.object({ key: z.string().regex(/^[a-z][a-z0-9_.-]{1,63}$/) });
const overrideSchema = z.object({
  scope: z.object({ kind: z.enum(['tenant', 'segment']), id: z.string().min(1).max(64) }),
  enabled: z.boolean(),
});
const flagBody = z.object({ enabled: z.boolean(), overrides: z.array(overrideSchema).max(FLAG_POLICY.maxOverrides).default([]) });
const scenariosBody = z.object({
  emptyState: z.boolean(),
  forceError: z.boolean(),
  forcedStatus: z.union([z.literal(401), z.literal(403), z.literal(429), z.null()]),
  latencyMs: z.number().int().min(0).max(10_000),
  quotaExceeded: z.boolean(),
  flagOverrides: z.record(z.string().max(64), z.boolean()),
});
const radius = z.enum(['none', 'sm', 'md', 'lg', 'xl']);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const variant = z.object({ radius: z.enum(['inherit', 'none', 'sm', 'md', 'lg', 'xl']).optional(), density: z.enum(['inherit', 'compact', 'comfortable']).optional() }).strict();
const tokensBody = z
  .object({
    palette: z.object({ primary: hex, accent: hex, success: hex, warning: hex, danger: hex }).strict(),
    fontPair: z.enum(['system', 'inter-inter', 'manrope-inter', 'sora-inter']),
    spacing: z.enum(['compact', 'comfortable', 'spacious']),
    radius,
    shadow: z.enum(['none', 'soft', 'medium']),
    density: z.enum(['compact', 'comfortable']),
    components: z.object({ button: variant.optional(), input: variant.optional(), table: variant.optional(), card: variant.optional() }).strict(),
  })
  .strict();
const publishBody = z.object({ note: z.string().max(1000) });
const rollbackBody = z.object({ versionId: z.string().min(1).max(64), reason: z.string().max(1000) });

const noStore = (reply: FastifyReply): void => {
  reply.header('cache-control', 'private, no-store');
};

/**
 * Rutas de administración del Control Plane (fases 6 a 11): usuarios, suplantación, banderas, pruebas y diseño. Misma
 * mecánica que las fases anteriores: guard del contrato (`x-cp-permission`) antes de leer el cuerpo, Zod en todo input,
 * `Idempotency-Key` en las mutaciones críticas y `If-Match` donde hay ediciones concurrentes.
 */
export const registerAdminRoutes = (
  app: FastifyInstance,
  kit: RouteKit,
  guardFor: ControlGuardFactory,
  deps: CpAdminDeps,
  originOf: (request: FastifyRequest) => RequestOrigin,
): void => {
  const idempotent = async (
    request: FastifyRequest,
    reply: FastifyReply,
    operation: string,
    payload: unknown,
    run: () => Promise<{ statusCode: number; body: unknown }>,
  ): Promise<FastifyReply> => {
    const actor = requireCp(request);
    const key = requireIdempotencyKey(request.headers['idempotency-key']);
    const result = await runIdempotent(deps, { accountId: actor.account.id, operation, key, payload }, run);
    reply.header('cache-control', 'no-store');
    return reply.code(result.statusCode).send(result.body);
  };

  /* Usuarios */
  kit.defineControl(app, 'cpUsersList', guardFor, async (request, reply) => {
    const { q, tenantId, status, page, pageSize } = parse(usersQuery, request.query);
    noStore(reply);
    const body: JsonResponse<'cpUsersList', 200> = await listUsers(deps, requireCp(request), {
      q: q === undefined || q === '' ? null : q,
      tenantId: tenantId ?? null,
      status: status ?? null,
      page,
      pageSize,
    });
    return body;
  });

  kit.defineControl(app, 'cpUserGet', guardFor, async (request, reply) => {
    const { userId } = parse(idParam, request.params);
    noStore(reply);
    const body: JsonResponse<'cpUserGet', 200> = await getUser(deps, requireCp(request), userId);
    return body;
  });

  kit.defineControl(app, 'cpUserRoleChange', guardFor, async (request, reply) => {
    const { userId } = parse(idParam, request.params);
    const input = parse(roleChangeBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpUserRoleChange', { userId, ...input }, async () => {
      const body: JsonResponse<'cpUserRoleChange', 200> = await changeUserRole(deps, actor, userId, input, origin);
      return { statusCode: 200, body };
    });
  });

  kit.defineControl(app, 'cpUserInvite', guardFor, async (request, reply) => {
    const input = parse(inviteBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpUserInvite', input, async () => {
      const body: JsonResponse<'cpUserInvite', 202> = await inviteUser(deps, actor, input, origin);
      return { statusCode: 202, body };
    });
  });

  kit.defineControl(app, 'cpUserResetAccess', guardFor, async (request, reply) => {
    const { userId } = parse(idParam, request.params);
    const { reason } = parse(reasonBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpUserResetAccess', { userId, reason }, async () => {
      await resetUserAccess(deps, actor, userId, reason, origin);
      return { statusCode: 202, body: null };
    });
  });

  /* Suplantación */
  kit.defineControl(app, 'cpImpersonationStart', guardFor, async (request, reply) => {
    const input = parse(impersonationBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    // El resultado guardado por idempotencia solo lleva el id: el token se emite aparte y nunca se almacena.
    const result = await runIdempotent(
      deps,
      { accountId: actor.account.id, operation: 'cpImpersonationStart', key: requireIdempotencyKey(request.headers['idempotency-key']), payload: input },
      async () => ({ statusCode: 201, body: { id: (await startImpersonation(deps, actor, { ...input, mode: input.mode satisfies ImpersonationMode }, origin)).id } }),
    );
    const { id } = parse(z.object({ id: z.string().min(1) }), result.body);
    reply.header('cache-control', 'no-store');
    const body: JsonResponse<'cpImpersonationStart', 201> = await issueImpersonationToken(deps, actor, id);
    return reply.code(201).send(body);
  });

  kit.defineControl(app, 'cpImpersonationCurrent', guardFor, async (request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpImpersonationCurrent', 200> = await currentImpersonation(deps, requireCp(request));
    return body;
  });

  kit.defineControl(app, 'cpImpersonationHandoff', guardFor, async (request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpImpersonationHandoff', 201> = await createHandoff(deps, requireCp(request), originOf(request));
    return reply.code(201).send(body);
  });

  // Pública (sin sesión): el código de un solo uso es la credencial. Nunca se cachea ni se registra.
  kit.define(app, 'impersonationExchange', async (request, reply) => {
    const { code } = parse(exchangeBody, request.body);
    noStore(reply);
    const body: JsonResponse<'impersonationExchange', 200> = await exchangeHandoff(deps, code, originOf(request));
    return body;
  });

  kit.defineControl(app, 'cpImpersonationEnd', guardFor, async (request, reply) => {
    await endImpersonation(deps, requireCp(request), originOf(request));
    return reply.code(204).send();
  });

  /* Banderas */
  kit.defineControl(app, 'cpFlagsList', guardFor, async (_request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpFlagsList', 200> = { items: await listFlags(deps) };
    return body;
  });

  kit.defineControl(app, 'cpFlagSet', guardFor, async (request, reply) => {
    const { key } = parse(flagKeyParam, request.params);
    const input = parse(flagBody, request.body);
    const expected = parseIfMatch(request.headers['if-match']);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpFlagSet', { key, expected, ...input }, async () => {
      const body: JsonResponse<'cpFlagSet', 200> = await setFlag(deps, actor, key, expected, input, origin);
      return { statusCode: 200, body };
    });
  });

  /* Pruebas */
  kit.defineControl(app, 'cpSandboxHealth', guardFor, async (_request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpSandboxHealth', 200> = await sandboxHealth(deps);
    return body;
  });

  kit.defineControl(app, 'cpSandboxScenariosGet', guardFor, async (request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpSandboxScenariosGet', 200> = await getScenarios(deps, requireCp(request));
    return body;
  });

  kit.defineControl(app, 'cpSandboxScenariosSet', guardFor, async (request, reply) => {
    const input = parse(scenariosBody, request.body);
    noStore(reply);
    const body: JsonResponse<'cpSandboxScenariosSet', 200> = await setScenarios(deps, requireCp(request), input, originOf(request));
    return body;
  });

  /* Diseño */
  const sandboxTenantParam = z.object({ tenantId: z.string().min(1).max(64) });
  const sandboxReason = z.object({ reason: z.string().max(1000) });
  const sandboxIdempotent = async (request: FastifyRequest, reply: FastifyReply, operation: string, payload: unknown, run: () => Promise<unknown>) => {
    const actor = requireCp(request);
    const key = requireIdempotencyKey(request.headers['idempotency-key']);
    const result = await runIdempotent(deps, { accountId: actor.account.id, operation, key, payload }, async () => ({ statusCode: 200, body: await run() }));
    reply.header('cache-control', 'no-store');
    return reply.code(result.statusCode).send(result.body);
  };

  kit.defineControl(app, 'cpSandboxTenantsList', guardFor, async (_request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpSandboxTenantsList', 200> = { items: await listSandboxTenants(deps) };
    return body;
  });

  kit.defineControl(app, 'cpSandboxTenantLabel', guardFor, async (request, reply) => {
    const { tenantId } = parse(sandboxTenantParam, request.params);
    const input = parse(z.object({ sandbox: z.boolean(), reason: z.string().max(1000) }), request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return sandboxIdempotent(request, reply, 'cpSandboxTenantLabel', { tenantId, ...input }, () => labelSandboxTenant(deps, actor, tenantId, input, origin));
  });

  kit.defineControl(app, 'cpSandboxTenantState', guardFor, async (request, reply) => {
    const { tenantId } = parse(sandboxTenantParam, request.params);
    const input = parse(z.object({ state: z.enum(SANDBOX_STATES), reason: z.string().max(1000) }), request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return sandboxIdempotent(request, reply, 'cpSandboxTenantState', { tenantId, ...input }, () => forceSandboxState(deps, actor, tenantId, input, origin));
  });

  kit.defineControl(app, 'cpSandboxTenantReset', guardFor, async (request, reply) => {
    const { tenantId } = parse(sandboxTenantParam, request.params);
    const { reason } = parse(sandboxReason, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return sandboxIdempotent(request, reply, 'cpSandboxTenantReset', { tenantId, reason }, () => resetSandboxTenant(deps, actor, tenantId, reason, origin));
  });

  kit.defineControl(app, 'cpDesignActive', guardFor, async (_request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpDesignActive', 200> = await activeDesign(deps);
    return body;
  });

  kit.defineControl(app, 'cpDesignDraftGet', guardFor, async (request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpDesignDraftGet', 200> = await getDraft(deps, requireCp(request));
    reply.header('etag', `"${body.version}"`);
    return body;
  });

  kit.defineControl(app, 'cpDesignDraftPut', guardFor, async (request, reply) => {
    const tokens = parse(tokensBody, request.body);
    const expected = parseIfMatch(request.headers['if-match']);
    noStore(reply);
    const body: JsonResponse<'cpDesignDraftPut', 200> = await putDraft(deps, requireCp(request), tokens, expected);
    reply.header('etag', `"${body.version}"`);
    return body;
  });

  kit.defineControl(app, 'cpDesignPublish', guardFor, async (request, reply) => {
    const { note } = parse(publishBody, request.body);
    const expected = parseIfMatch(request.headers['if-match']);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpDesignPublish', { note, expected }, async () => {
      const body: JsonResponse<'cpDesignPublish', 201> = await publishDraft(deps, actor, note, expected, origin);
      return { statusCode: 201, body };
    });
  });

  kit.defineControl(app, 'cpDesignVersions', guardFor, async (_request, reply) => {
    noStore(reply);
    const body: JsonResponse<'cpDesignVersions', 200> = { items: await listVersions(deps) };
    return body;
  });

  kit.defineControl(app, 'cpDesignRollback', guardFor, async (request, reply) => {
    const input = parse(rollbackBody, request.body);
    const actor = requireCp(request);
    const origin = originOf(request);
    return idempotent(request, reply, 'cpDesignRollback', input, async () => {
      const body: JsonResponse<'cpDesignRollback', 200> = await rollbackDesign(deps, actor, input, origin);
      return { statusCode: 200, body };
    });
  });
};
