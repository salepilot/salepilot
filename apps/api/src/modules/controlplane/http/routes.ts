import { cpPermissionSchema, cpRoleSchema, GLOBAL_SCOPE } from '@salepilot/auth-rbac';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { AppError, validationFailed } from '../../../shared/errors.js';
import { setAccountRole, listAccounts } from '../application/accountUseCases.js';
import { login, logout, refresh, toAccountView, verifyMfa, type CpAuthDeps, type CpIssuedSession, type RequestOrigin } from '../application/authUseCases.js';
import { confirmMfaEnrollment, regenerateRecoveryCodes, resetAccountMfa, startMfaEnrollment } from '../application/mfaUseCases.js';
import { requireScope } from '../application/scope.js';
import { withCsrfCheck } from './csrf.js';
import { createControlGuardFactory, requireCp } from './guard.js';
import { requireIdempotencyKey, runIdempotent, type IdempotencyDeps } from '../application/idempotency.js';
import { getMetricsOverview, type CpMetricsDeps } from '../application/metricsUseCases.js';
import { listPlans, updatePlan, type CpPlanDeps } from '../application/planUseCases.js';
import { listFlags, setFlag, type CpFlagDeps } from '../application/flagUseCases.js';
import { getActiveDesign, getDraft, listVersions, publishDraft, rollbackDesign, saveDraft, type CpDesignDeps } from '../application/designUseCases.js';
import { DESIGN_POLICY } from '../domain/design.js';
import { getScenarios, sandboxHealth, setScenarios, type CpSandboxDeps } from '../application/sandboxUseCases.js';
import { changeUserRole, listUsers, resetUserAccess, type CpUserDeps } from '../application/userUseCases.js';
import { CP_USERS_POLICY } from '../domain/users.js';
import { CP_USER_STATUSES } from '../domain/userTypes.js';
import { FLAG_POLICY } from '../domain/flags.js';
import { SANDBOX_POLICY } from '../domain/sandbox.js';
import { parseIfMatch } from '../application/concurrency.js';
import { activateTenant, getTenant, listTenants, suspendTenant, type CpTenantDeps } from '../application/tenantUseCases.js';
import type { AuditFilter } from '../application/ports.js';
import { isCalendarDate } from '../domain/metrics.js';
import { CATALOG_RANGES } from '../domain/planPolicy.js';
import { CP_TENANTS_POLICY, TENANT_SORT_FIELDS } from '../domain/tenants.js';
import type { AuditEntry } from '../domain/types.js';

export type CpRouteDeps = CpAuthDeps & IdempotencyDeps & CpMetricsDeps & CpTenantDeps & CpPlanDeps & CpFlagDeps & CpUserDeps & CpDesignDeps & Omit<CpSandboxDeps, 'health'>;

export interface CpHttpOptions {
  cookieSecure: boolean;
  /** Orígenes exactos permitidos (`CORS_ALLOWED_ORIGINS`): si llega `Origin`, debe estar aquí. Vacío = solo se exige la cabecera. */
  allowedOrigins?: readonly string[];
}

/** `__Host-` exige HTTPS, `Path=/` y ausencia de `Domain`; sobre http local no puede usarse. */
const cookieNameFor = (secure: boolean): string => (secure ? '__Host-cp_refresh' : 'cp_refresh');

const originOf = (request: FastifyRequest): RequestOrigin => ({
  ip: request.ip,
  userAgent: (request.headers['user-agent'] ?? '').slice(0, 200),
});

const accountParams = z.object({ accountId: z.string().min(1) });
const roleBody = z.object({ role: cpRoleSchema, extraPermissions: z.array(cpPermissionSchema).max(40).optional() });
const mfaToken = z.string().min(1).max(256);
const totpCode = z.string().regex(/^[0-9]{6}$/);
const mfaVerifyBody = z.object({ mfaToken, code: z.string().regex(/^([0-9]{6}|[0-9A-Za-z]{5}-?[0-9A-Za-z]{5})$/) });
const enrollStartBody = z.object({ mfaToken });
const enrollConfirmBody = z.object({ mfaToken, code: totpCode });
const totpOnlyBody = z.object({ code: totpCode });
const mfaResetBody = z.object({ reason: z.string().trim().min(10).max(500) });
const AUDIT_MAX_LIMIT = 100;
const auditQuery = z.object({
  actorId: z.string().min(1).max(64).optional(),
  action: z.string().min(1).max(64).optional(),
  resourceType: z.string().min(1).max(64).optional(),
  tenantId: z.string().min(1).max(64).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  cursor: z.string().regex(/^\d{1,12}$/).optional(),
  limit: z.coerce.number().int().min(1).max(AUDIT_MAX_LIMIT).default(50),
});

const calendarDate = z.string().refine(isCalendarDate, { message: 'Usa una fecha válida con el formato AAAA-MM-DD.' });
const metricsQuery = z.object({
  from: calendarDate,
  to: calendarDate,
  tenantId: z.string().min(1).max(64).optional(),
  status: z.enum(['active', 'trial', 'suspended']).optional(),
});

const tenantParams = z.object({ tenantId: z.string().min(1).max(64) });
const reasonBody = z.object({ reason: z.string().max(CP_TENANTS_POLICY.reasonMaxLength * 2) });
const tenantsQuery = z.object({
  q: z
    .string()
    .max(CP_TENANTS_POLICY.maxSearchLength)
    .transform((value) => value.trim())
    .optional(),
  status: z.enum(['active', 'trial', 'suspended']).optional(),
  sort: z.enum(TENANT_SORT_FIELDS).default('createdAt'),
  dir: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(CP_TENANTS_POLICY.maxPageSize).default(CP_TENANTS_POLICY.defaultPageSize),
});

const planParams = z.object({ planId: z.enum(['plan_free', 'plan_pro', 'plan_business']) });
const limitValue = z.number().int().min(CATALOG_RANGES.limit.min).max(CATALOG_RANGES.limit.max);
const multiplier = z
  .number()
  .min(CATALOG_RANGES.multiplier.min)
  .max(CATALOG_RANGES.multiplier.max)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, { message: 'Usa hasta 2 decimales.' });
const boundedInt = (range: { min: number; max: number }) => z.number().int().min(range.min).max(range.max);
const planBody = z
  .object({
    costCopMonth: boundedInt(CATALOG_RANGES.costCopMonth),
    limits: z
      .object({
        messages_month: limitValue,
        channels: limitValue,
        seats: limitValue,
        connectors: limitValue,
        ai_tokens: limitValue,
        import_rows_per_job: limitValue,
        bookings_month: limitValue,
        'booking.professionals': limitValue,
      })
      .strict(),
    features: z
      .object({
        'channels.instagram': z.boolean(),
        'bot.simulator': z.boolean(),
        'bot.simulator.ai': z.boolean(),
        'analytics.export': z.boolean(),
        'store.assistant': z.boolean(),
        'assistant.citations': z.boolean(),
        'payments.in_chat': z.boolean(),
        bookings: z.boolean(),
        'bookings.recurrence': z.boolean(),
        'bookings.waitlist': z.boolean(),
        'bookings.deposits': z.boolean(),
        'crm.pipeline': z.boolean(),
        'connectors.custom_webhook': z.boolean(),
      })
      .strict(),
    commercial: z
      .object({
        launchMultiplier: multiplier,
        regularMultiplier: multiplier,
        launchMonths: boundedInt(CATALOG_RANGES.launchMonths),
        annualDiscountPercent: boundedInt(CATALOG_RANGES.annualDiscountPercent),
        trialDays: boundedInt(CATALOG_RANGES.trialDays),
        trialDataRetentionDays: boundedInt(CATALOG_RANGES.trialDataRetentionDays),
      })
      .strict()
      .optional(),
    reason: z.string().max(CP_TENANTS_POLICY.reasonMaxLength * 2),
  })
  .strict();

const flagParams = z.object({ key: z.string().regex(/^[a-z][a-z0-9_.-]{1,63}$/) });
const flagBody = z
  .object({
    enabled: z.boolean(),
    overrides: z
      .array(z.object({ scope: z.object({ kind: z.enum(['tenant', 'segment']), id: z.string().min(1).max(64) }).strict(), enabled: z.boolean() }).strict())
      .max(FLAG_POLICY.maxOverrides)
      .default([]),
    reason: z.string().max(CP_TENANTS_POLICY.reasonMaxLength * 2),
  })
  .strict();

const userParams = z.object({ userId: z.string().min(1).max(64) });
const usersQuery = z.object({
  q: z
    .string()
    .max(CP_USERS_POLICY.maxSearchLength)
    .transform((value) => value.trim())
    .optional(),
  tenantId: z.string().min(1).max(64).optional(),
  status: z.enum(CP_USER_STATUSES).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(CP_USERS_POLICY.maxPageSize).default(CP_USERS_POLICY.defaultPageSize),
});
const userRoleBody = z
  .object({ tenantId: z.string().min(1).max(64), role: z.enum(['owner', 'admin', 'agent', 'viewer']), reason: z.string().max(CP_TENANTS_POLICY.reasonMaxLength * 2) })
  .strict();
const userReasonBody = z.object({ reason: z.string().max(CP_TENANTS_POLICY.reasonMaxLength * 2) });
const sandboxBody = z
  .object({
    emptyState: z.boolean(),
    forceError: z.boolean(),
    latencyMs: z.number().int().min(0).max(SANDBOX_POLICY.maxLatencyMs),
    quotaExceeded: z.boolean(),
    flagOverrides: z.record(z.string().min(1).max(64), z.boolean()),
  })
  .strict();

const variant = z.object({ radius: z.enum(['inherit', 'none', 'sm', 'md', 'lg', 'xl']).optional(), density: z.enum(['inherit', 'compact', 'comfortable']).optional() }).strict();
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Usa un color con el formato #rrggbb.');
const designTokensBody = z
  .object({
    palette: z.object({ primary: hex, accent: hex, success: hex, warning: hex, danger: hex }).strict(),
    fontPair: z.enum(['system', 'inter-inter', 'manrope-inter', 'sora-inter']),
    spacing: z.enum(['compact', 'comfortable', 'spacious']),
    radius: z.enum(['none', 'sm', 'md', 'lg', 'xl']),
    shadow: z.enum(['none', 'soft', 'medium']),
    density: z.enum(['compact', 'comfortable']),
    components: z.object({ button: variant.optional(), input: variant.optional(), table: variant.optional(), card: variant.optional() }).strict(),
  })
  .strict();
const designPublishBody = z.object({ note: z.string().max(DESIGN_POLICY.noteMaxLength * 2) }).strict();
const designRollbackBody = z.object({ versionId: z.string().min(1).max(64), reason: z.string().max(CP_TENANTS_POLICY.reasonMaxLength * 2) }).strict();

const toAuditView =(entry: AuditEntry): JsonResponse<'cpAuditList', 200>['items'][number] => ({
  id: entry.id,
  at: entry.at.toISOString(),
  actor: entry.actor,
  action: entry.action,
  resource: entry.resource,
  origin: entry.origin,
  impersonationId: entry.impersonationId,
  reason: entry.reason,
  summary: entry.summary,
  prevHash: entry.prevHash,
  hash: entry.hash,
});

/**
 * Rutas del Control Plane: acceso con segundo factor, sesión, cuentas del plano y Audit Log. Cada operación sale de
 * `api/openapi.yaml` (`/cp/*`, `x-cp-permission`) y el guard común valida sesión y permiso antes de leer el cuerpo.
 */
export const createCpRoutes =
  (deps: CpRouteDeps, guardDeps: Parameters<typeof createControlGuardFactory>[0], options: CpHttpOptions): RouteModule =>
  (app, kit) => {
    const guardFor = withCsrfCheck(createControlGuardFactory(guardDeps), options.allowedOrigins ?? []);
    const REFRESH_COOKIE = cookieNameFor(options.cookieSecure);
    /** La cookie solo viaja a las rutas de acceso del Control Plane, nunca al resto del API. */
    const REFRESH_COOKIE_PATH = `${kit.prefix}/cp/auth`;
    const setRefreshCookie = (reply: FastifyReply, token: string, expires: Date): void => {
      reply.setCookie(REFRESH_COOKIE, token, {
        httpOnly: true,
        secure: options.cookieSecure,
        sameSite: 'strict',
        path: REFRESH_COOKIE_PATH,
        expires,
      });
    };
    const noStore = (reply: FastifyReply): void => {
      reply.header('cache-control', 'no-store');
    };

    kit.defineControl(app, 'cpAuthLogin', guardFor, async (request, reply) => {
      noStore(reply);
      const result = await login(deps, request.body, originOf(request));
      const body: JsonResponse<'cpAuthLogin', 200> = result;
      return body;
    });

    /** Fija la cookie del refresh y devuelve la parte pública de la sesión (el refresh nunca va en el cuerpo). */
    const deliverSession = (reply: FastifyReply, session: CpIssuedSession): JsonResponse<'cpAuthRefresh', 200> => {
      setRefreshCookie(reply, session.refreshToken, session.refreshExpiresAt);
      return { accessToken: session.accessToken, expiresIn: session.expiresIn, account: session.account };
    };

    kit.defineControl(app, 'cpAuthMfaVerify', guardFor, async (request, reply) => {
      noStore(reply);
      const session = await verifyMfa(deps, mfaVerifyBody.parse(request.body), originOf(request));
      const body: JsonResponse<'cpAuthMfaVerify', 200> = {
        ...deliverSession(reply, session),
        recoveryCodesRemaining: session.recoveryCodesRemaining,
      };
      return body;
    });

    kit.defineControl(app, 'cpAuthMfaEnrollStart', guardFor, async (request, reply) => {
      noStore(reply);
      const body: JsonResponse<'cpAuthMfaEnrollStart', 200> = await startMfaEnrollment(
        deps,
        enrollStartBody.parse(request.body),
        originOf(request),
      );
      return body;
    });

    kit.defineControl(app, 'cpAuthMfaEnrollConfirm', guardFor, async (request, reply) => {
      noStore(reply);
      const session = await confirmMfaEnrollment(deps, enrollConfirmBody.parse(request.body), originOf(request));
      const body: JsonResponse<'cpAuthMfaEnrollConfirm', 200> = {
        ...deliverSession(reply, session),
        recoveryCodes: session.recoveryCodes,
      };
      return body;
    });

    kit.defineControl(app, 'cpAuthRecoveryCodesRegenerate', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const input = totpOnlyBody.parse(request.body);
      const key = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      noStore(reply);
      const result = await runIdempotent(
        deps,
        { accountId: actor.account.id, operation: 'cpAuthRecoveryCodesRegenerate', key, payload: input },
        async () => {
          const body: JsonResponse<'cpAuthRecoveryCodesRegenerate', 200> = await regenerateRecoveryCodes(deps, actor, input, origin);
          return { statusCode: 200, body };
        },
        // Los códigos no se guardan en la tabla de idempotencia: repetir la clave no los vuelve a mostrar.
        () => ({ statusCode: 409, body: null }),
      );
      if (result.statusCode !== 200) {
        throw new AppError(
          409,
          'recovery_codes_already_issued',
          'Esos códigos ya se entregaron con esta solicitud y no se vuelven a mostrar. Si no los guardaste, genera otros.',
        );
      }
      return reply.code(200).send(result.body);
    });

    kit.defineControl(app, 'cpAuthRefresh', guardFor, async (request, reply) => {
      noStore(reply);
      const session = await refresh(deps, request.cookies[REFRESH_COOKIE], originOf(request));
      return deliverSession(reply, session);
    });

    kit.defineControl(app, 'cpAuthLogout', guardFor, async (request, reply) => {
      await logout(deps, requireCp(request).account, request.cookies[REFRESH_COOKIE], originOf(request));
      reply.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
      return reply.code(204).send();
    });

    kit.defineControl(app, 'cpAuthMe', guardFor, async (request, reply) => {
      noStore(reply);
      const body: JsonResponse<'cpAuthMe', 200> = toAccountView(requireCp(request).account, deps.clock.now());
      return body;
    });

    kit.defineControl(app, 'cpAccountsList', guardFor, async () => {
      const body: JsonResponse<'cpAccountsList', 200> = { items: await listAccounts(deps) };
      return body;
    });

    kit.defineControl(app, 'cpAccountRoleSet', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const { accountId } = accountParams.parse(request.params);
      const input = roleBody.parse(request.body);
      const key = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpAccountRoleSet', key, payload: { accountId, ...input } }, async () => {
        const body: JsonResponse<'cpAccountRoleSet', 200> = await setAccountRole(
          deps,
          actor,
          accountId,
          { role: input.role, extraPermissions: input.extraPermissions ?? [] },
          origin,
        );
        return { statusCode: 200, body };
      });
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpAccountMfaReset', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const { accountId } = accountParams.parse(request.params);
      const { reason } = mfaResetBody.parse(request.body);
      const key = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpAccountMfaReset', key, payload: { accountId, reason } }, async () => {
        const body: JsonResponse<'cpAccountMfaReset', 200> = await resetAccountMfa(deps, actor, accountId, reason, origin);
        return { statusCode: 200, body };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpAuditList', guardFor, async (request) => {
      const parsed = auditQuery.safeParse(request.query);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const { cursor, limit, ...rest } = parsed.data;
      const filter: AuditFilter = rest;
      const rows = await deps.audit.list(filter, cursor === undefined ? null : Number(cursor), limit + 1);
      const page = rows.slice(0, limit);
      const last = page[page.length - 1];
      const body: JsonResponse<'cpAuditList', 200> = {
        items: page.map(toAuditView),
        nextCursor: rows.length > limit && last ? String(last.seq) : null,
      };
      return body;
    });
    kit.defineControl(app, 'cpTenantsList', guardFor, async (request, reply) => {
      const parsed = tenantsQuery.safeParse(request.query);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const { q, status, ...rest } = parsed.data;
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpTenantsList', 200> = await listTenants(deps, requireCp(request), {
        ...rest,
        q: q === undefined || q === '' ? null : q,
        status: status ?? null,
      });
      return body;
    });

    kit.defineControl(app, 'cpTenantGet', guardFor, async (request, reply) => {
      const { tenantId } = tenantParams.parse(request.params);
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpTenantGet', 200> = await getTenant(deps, requireCp(request), tenantId);
      return body;
    });

    kit.defineControl(app, 'cpTenantSuspend', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const { tenantId } = tenantParams.parse(request.params);
      const { reason } = reasonBody.parse(request.body);
      const key = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpTenantSuspend', key, payload: { tenantId, reason } }, async () => {
        const body: JsonResponse<'cpTenantSuspend', 200> = await suspendTenant(deps, actor, tenantId, reason, origin);
        return { statusCode: 200, body };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpTenantActivate', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const { tenantId } = tenantParams.parse(request.params);
      const { reason } = reasonBody.parse(request.body);
      const key = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpTenantActivate', key, payload: { tenantId, reason } }, async () => {
        const body: JsonResponse<'cpTenantActivate', 200> = await activateTenant(deps, actor, tenantId, reason, origin);
        return { statusCode: 200, body };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpPlansList', guardFor, async (request, reply) => {
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpPlansList', 200> = await listPlans(deps, requireCp(request));
      return body;
    });

    kit.defineControl(app, 'cpPlanUpdate', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const { planId } = planParams.parse(request.params);
      const parsed = planBody.safeParse(request.body);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const { reason, commercial, ...rest } = parsed.data;
      const change = commercial === undefined ? rest : { ...rest, commercial };
      const expectedVersion = parseIfMatch(request.headers['if-match']);
      const key = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpPlanUpdate', key, payload: { planId, expectedVersion, ...parsed.data } }, async () => {
        const body: JsonResponse<'cpPlanUpdate', 200> = await updatePlan(deps, actor, planId, change, reason, expectedVersion, origin);
        return { statusCode: 200, body };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpFlagsList', guardFor, async (request, reply) => {
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpFlagsList', 200> = await listFlags(deps, requireCp(request));
      return body;
    });

    kit.defineControl(app, 'cpFlagSet', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const { key } = flagParams.parse(request.params);
      const parsed = flagBody.safeParse(request.body);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const { reason, ...change } = parsed.data;
      const expectedVersion = parseIfMatch(request.headers['if-match']);
      const idemKey = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpFlagSet', key: idemKey, payload: { key, expectedVersion, ...parsed.data } }, async () => {
        const body: JsonResponse<'cpFlagSet', 200> = await setFlag(deps, actor, key, change, reason, expectedVersion, origin);
        return { statusCode: 200, body };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpUsersList', guardFor, async (request, reply) => {
      const parsed = usersQuery.safeParse(request.query);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const { q, tenantId, status, ...rest } = parsed.data;
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpUsersList', 200> = await listUsers(deps, requireCp(request), {
        ...rest,
        q: q === undefined || q === '' ? null : q,
        tenantId: tenantId ?? null,
        status: status ?? null,
      });
      return body;
    });

    kit.defineControl(app, 'cpUserRoleChange', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const { userId } = userParams.parse(request.params);
      const parsed = userRoleBody.safeParse(request.body);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const { reason, ...input } = parsed.data;
      const idemKey = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpUserRoleChange', key: idemKey, payload: { userId, ...parsed.data } }, async () => {
        const body: JsonResponse<'cpUserRoleChange', 200> = await changeUserRole(deps, actor, userId, input, reason, origin);
        return { statusCode: 200, body };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpUserResetAccess', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const { userId } = userParams.parse(request.params);
      const { reason } = userReasonBody.parse(request.body);
      const idemKey = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpUserResetAccess', key: idemKey, payload: { userId, reason } }, async () => {
        await resetUserAccess(deps, actor, userId, reason, origin);
        return { statusCode: 202, body: null };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send();
    });

    kit.defineControl(app, 'cpSandboxHealth', guardFor, async (request, reply) => {
      reply.header('cache-control', 'no-store');
      const body: JsonResponse<'cpSandboxHealth', 200> = await sandboxHealth(deps, requireCp(request));
      return body;
    });

    kit.defineControl(app, 'cpSandboxScenariosGet', guardFor, async (request, reply) => {
      reply.header('cache-control', 'no-store');
      const body: JsonResponse<'cpSandboxScenariosGet', 200> = await getScenarios(deps, requireCp(request));
      return body;
    });

    kit.defineControl(app, 'cpSandboxScenariosSet', guardFor, async (request, reply) => {
      const parsed = sandboxBody.safeParse(request.body);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      reply.header('cache-control', 'no-store');
      const body: JsonResponse<'cpSandboxScenariosSet', 200> = await setScenarios(deps, requireCp(request), parsed.data);
      return body;
    });

    kit.defineControl(app, 'cpDesignActive', guardFor, async (request, reply) => {
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpDesignActive', 200> = await getActiveDesign(deps, requireCp(request));
      return body;
    });

    kit.defineControl(app, 'cpDesignDraftGet', guardFor, async (request, reply) => {
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpDesignDraftGet', 200> = await getDraft(deps, requireCp(request));
      return body;
    });

    kit.defineControl(app, 'cpDesignDraftPut', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const parsed = designTokensBody.safeParse(request.body);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const expectedVersion = parseIfMatch(request.headers['if-match']);
      reply.header('cache-control', 'no-store');
      const body: JsonResponse<'cpDesignDraftPut', 200> = await saveDraft(deps, actor, parsed.data, expectedVersion);
      return body;
    });

    kit.defineControl(app, 'cpDesignPublish', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const parsed = designPublishBody.safeParse(request.body);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const expectedVersion = parseIfMatch(request.headers['if-match']);
      const idemKey = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpDesignPublish', key: idemKey, payload: { expectedVersion, ...parsed.data } }, async () => {
        const body: JsonResponse<'cpDesignPublish', 201> = await publishDraft(deps, actor, parsed.data.note, expectedVersion, origin);
        return { statusCode: 201, body };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpDesignVersions', guardFor, async (request, reply) => {
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpDesignVersions', 200> = await listVersions(deps, requireCp(request));
      return body;
    });

    kit.defineControl(app, 'cpDesignRollback', guardFor, async (request, reply) => {
      const actor = requireCp(request);
      const parsed = designRollbackBody.safeParse(request.body);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const idemKey = requireIdempotencyKey(request.headers['idempotency-key']);
      const origin = originOf(request);
      const result = await runIdempotent(deps, { accountId: actor.account.id, operation: 'cpDesignRollback', key: idemKey, payload: parsed.data }, async () => {
        const body: JsonResponse<'cpDesignRollback', 200> = await rollbackDesign(deps, actor, parsed.data.versionId, parsed.data.reason, origin);
        return { statusCode: 200, body };
      });
      reply.header('cache-control', 'no-store');
      return reply.code(result.statusCode).send(result.body);
    });

    kit.defineControl(app, 'cpMetricsOverview', guardFor, async (request, reply) => {
      const parsed = metricsQuery.safeParse(request.query);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: issue.message })));
      }
      const { tenantId, status, from, to } = parsed.data;
      const context = requireCp(request);
      // Sin negocio, se piden agregados de toda la plataforma (alcance global); con negocio, hace falta además poder verlo (tenant:read).
      if (tenantId === undefined) {
        requireScope(context, 'metrics:read_aggregate', GLOBAL_SCOPE);
      } else {
        requireScope(context, 'metrics:read_aggregate', { kind: 'tenant', tenantId });
        requireScope(context, 'tenant:read', { kind: 'tenant', tenantId });
      }
      reply.header('cache-control', 'private, no-store');
      const body: JsonResponse<'cpMetricsOverview', 200> = await getMetricsOverview(deps, {
        from,
        to,
        tenantId: tenantId ?? null,
        status: status ?? null,
      });
      return body;
    });
  };
