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
import { activateTenant, getTenant, listTenants, suspendTenant, type CpTenantDeps } from '../application/tenantUseCases.js';
import type { AuditFilter } from '../application/ports.js';
import { isCalendarDate } from '../domain/metrics.js';
import { CP_TENANTS_POLICY, TENANT_SORT_FIELDS } from '../domain/tenants.js';
import type { AuditEntry } from '../domain/types.js';

export type CpRouteDeps = CpAuthDeps & IdempotencyDeps & CpMetricsDeps & CpTenantDeps;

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

const toAuditView = (entry: AuditEntry): JsonResponse<'cpAuditList', 200>['items'][number] => ({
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
