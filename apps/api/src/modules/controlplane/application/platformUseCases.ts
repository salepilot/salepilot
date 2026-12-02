import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { blockExists, blockNotActive, notFound, planChangeImpactsTenants, requestAlreadyClosed, validationFailed, versionConflict } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import type { Clock } from '../../auth/application/ports.js';
import {
  ABUSE_POLICY,
  PLAN_KEYS,
  PRIVACY_POLICY,
  SUPPORT_POLICY,
  dueDateOf,
  isBlockActive,
  looksLikePersonalData,
  plansProblems,
  riskyChanges,
  type AbuseBlockRecord,
  type PlanImpact,
  type PlanKey,
  type PlansConfig,
  type PlansRecord,
  type PrivacyChannel,
  type PrivacyKind,
  type PrivacyRequestRecord,
  type PrivacyStatus,
  type SupportKind,
  type SupportPriority,
  type SupportStatus,
  type SupportTicketRecord,
} from '../domain/platform.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { assertVersion } from './concurrency.js';
import { requireScope } from './guard.js';
import type {
  AuditStore,
  CpAbuseStore,
  CpAccountStore,
  CpBillingPort,
  CpJobsPort,
  CpMailBudgetPort,
  CpPlanImpactPort,
  CpPlansStore,
  CpPrivacyStore,
  CpSupportStore,
  CpTenantOverviewPort,
  CpTenantStore,
  CpWebhookFailureStore,
} from './ports.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';

export interface CpPlatformDeps {
  plans: CpPlansStore;
  planDefaults: { names: Readonly<Record<PlanKey, string>>; config: PlansConfig };
  impact: CpPlanImpactPort;
  jobs: CpJobsPort;
  mailBudget: CpMailBudgetPort;
  webhookFailures: CpWebhookFailureStore;
  tenantOverview: CpTenantOverviewPort;
  privacy: CpPrivacyStore;
  support: CpSupportStore;
  abuse: CpAbuseStore;
  tenants: CpTenantStore;
  billing: CpBillingPort;
  accounts: CpAccountStore;
  audit: AuditStore;
  clock: Clock;
}

const DAY_MS = 86_400_000;
const actorOf = (actor: CpRequestContext): { accountId: string; role: typeof actor.account.role } => ({ accountId: actor.account.id, role: actor.account.role });
const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);
const failWith = (problems: ReadonlyArray<{ field: string; error: string }>): void => {
  if (problems.length > 0) throw validationFailed(problems);
};

/** Nombre del negocio con una caché por petición; un negocio que ya no existe se muestra con un texto neutro. */
const nameResolver = (deps: CpPlatformDeps) => {
  const cache = new Map<string, string>();
  return async (tenantId: string): Promise<string> => {
    const cached = cache.get(tenantId);
    if (cached !== undefined) return cached;
    const name = (await deps.tenants.get(tenantId))?.name ?? 'Negocio no disponible';
    cache.set(tenantId, name);
    return name;
  };
};

/* ───────────────────────────── Planes y límites ───────────────────────────── */

export type CpPlansView = JsonResponse<'cpPlansGet', 200>;

const loadPlans = async (deps: CpPlatformDeps): Promise<PlansRecord & { isDefault: boolean }> => {
  const stored = await deps.plans.get();
  return stored ? { ...stored, isDefault: false } : { config: deps.planDefaults.config, version: 1, updatedAt: null, isDefault: true };
};

const toPlansView = (deps: CpPlatformDeps, record: PlansRecord & { isDefault: boolean }): CpPlansView => ({
  plans: PLAN_KEYS.map((planId) => ({
    planId,
    name: deps.planDefaults.names[planId],
    limits: { ...record.config[planId].limits },
    features: { ...record.config[planId].features },
  })),
  version: record.version,
  updatedAt: iso(record.updatedAt),
  isDefault: record.isDefault,
});

export const getPlans = async (deps: CpPlatformDeps, actor: CpRequestContext): Promise<CpPlansView> => {
  requireScope(actor, 'billing:read', { kind: 'global' });
  return toPlansView(deps, await loadPlans(deps));
};

const describeImpact = (impact: PlanImpact): string =>
  impact.kind === 'limit' ? `${impact.planId}.${impact.key} ${String(impact.from)} → ${String(impact.to)}` : `${impact.planId}.${impact.key} apagada`;

/**
 * Cambia los cupos y las funciones de los planes (`plans:write`, solo SUPER_ADMIN). Motivo, `If-Match`, validación del
 * conjunto (enteros, Gratuito ≤ Pro ≤ Business, funciones de Pro dentro de Business) y aviso de impacto: si un cupo baja por
 * debajo de lo que algún negocio ya usa, o se apaga una función de un plan con negocios, responde 409 con el detalle y solo
 * continúa con `acknowledgeImpact`. Quién ya tiene más de lo permitido no pierde datos: las guardas impiden crear más.
 */
export const setPlans = async (
  deps: CpPlatformDeps,
  actor: CpRequestContext,
  expectedVersion: number,
  input: { plans: ReadonlyArray<{ planId: PlanKey; limits: Record<string, number>; features: Record<string, boolean> }>; reason: string; acknowledgeImpact?: boolean },
  origin: RequestOrigin,
): Promise<CpPlansView> => {
  requireScope(actor, 'plans:write', { kind: 'global' });
  const reason = cleanReason(input.reason);
  const current = await loadPlans(deps);
  assertVersion(current.version, expectedVersion);
  const byPlan = new Map(input.plans.map((plan) => [plan.planId, plan]));
  failWith(PLAN_KEYS.filter((planId) => !byPlan.has(planId)).map((planId) => ({ field: 'plans', error: `Falta el plan ${planId}.` })));
  const pick = (planId: PlanKey) => {
    const plan = byPlan.get(planId);
    return { limits: { ...(plan?.limits ?? {}) }, features: { ...(plan?.features ?? {}) } };
  };
  const next: PlansConfig = { plan_free: pick('plan_free'), plan_pro: pick('plan_pro'), plan_business: pick('plan_business') };
  failWith(plansProblems(next, deps.planDefaults.config));

  const impacts: PlanImpact[] = [];
  for (const change of riskyChanges(current.config, next)) {
    const affectedTenants =
      change.kind === 'limit' && typeof change.to === 'number'
        ? await deps.impact.tenantsOverLimit(change.planId, change.key, change.to)
        : await deps.impact.tenantsOnPlan(change.planId);
    if (affectedTenants > 0) impacts.push({ ...change, affectedTenants });
  }
  if (impacts.length > 0 && input.acknowledgeImpact !== true) {
    throw planChangeImpactsTenants(impacts);
  }
  if ((await deps.plans.save(next, expectedVersion, deps.clock.now())) === 'conflict') {
    throw versionConflict();
  }
  const changed: string[] = [];
  for (const planId of PLAN_KEYS) {
    for (const [key, to] of Object.entries(next[planId].limits)) {
      const from = current.config[planId].limits[key];
      if (from !== to) changed.push(`${planId}.${key} ${String(from)} → ${String(to)}`);
    }
    for (const [key, to] of Object.entries(next[planId].features)) {
      const from = current.config[planId].features[key];
      if (from !== to) changed.push(`${planId}.${key} ${from ? 'activa' : 'apagada'} → ${to ? 'activa' : 'apagada'}`);
    }
  }
  const shown = changed.slice(0, 20).join('; ');
  const more = changed.length > 20 ? `; y ${changed.length - 20} cambios más` : '';
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'plans.set',
    resource: { type: 'plans', id: 'entitlements', tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: `${changed.length === 0 ? 'Sin cambios de valores' : shown + more}.${impacts.length > 0 ? ` Impacto confirmado: ${impacts.map(describeImpact).join(', ')}.` : ''}`,
  });
  return toPlansView(deps, await loadPlans(deps));
};

/* ───────────────────────────── Operación ───────────────────────────── */

export type CpOpsView = JsonResponse<'cpOpsOverview', 200>;
export type CpJobRunResultView = JsonResponse<'cpOpsJobRun', 200>;

const bogotaDate = (date: Date): string => new Date(date.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);

const WEBHOOK_LIST_LIMIT = 20;

export const getOps = async (deps: CpPlatformDeps, actor: CpRequestContext): Promise<CpOpsView> => {
  requireScope(actor, 'ops:read', { kind: 'global' });
  const now = deps.clock.now();
  const [runs, queue, budget, recent, failures24h] = await Promise.all([
    deps.jobs.lastRuns(),
    deps.jobs.queueCounts(),
    deps.mailBudget.snapshot(now),
    deps.webhookFailures.recent(WEBHOOK_LIST_LIMIT),
    deps.webhookFailures.countSince(new Date(now.getTime() - DAY_MS)),
  ]);
  const byName = new Map(runs.map((run) => [run.name, run]));
  const jobs: CpOpsView['jobs'] = deps.jobs.names().map((name) => {
    const run = byName.get(name);
    return run
      ? { name, lastRunAt: run.lastRunAt.toISOString(), status: run.status, durationMs: run.durationMs, error: run.error, trigger: run.trigger, summary: run.summary }
      : { name, lastRunAt: null, status: 'never', durationMs: null, error: null, trigger: null, summary: {} };
  });
  const used = budget.codes + budget.invitations + (budget.bookings ?? 0);
  return {
    generatedAt: now.toISOString(),
    jobs,
    queue,
    mail: { day: bogotaDate(now), limit: budget.limit, codes: budget.codes, invitations: budget.invitations, bookings: budget.bookings, used, remaining: Math.max(0, budget.limit - used) },
    webhooks: {
      failures24h,
      items: recent.map((item) => ({ id: item.id, provider: item.provider, at: item.at.toISOString(), status: item.status, reason: item.reason, tenantId: item.tenantId, retryable: item.retryable })),
    },
  };
};

/** Ejecuta un trabajo programado a mano (`ops:run`, solo SUPER_ADMIN). Con el mismo bloqueo que el cron: si ya corre, `skipped`. */
export const runJob = async (deps: CpPlatformDeps, actor: CpRequestContext, name: string, rawReason: string, origin: RequestOrigin): Promise<CpJobRunResultView> => {
  requireScope(actor, 'ops:run', { kind: 'global' });
  const reason = cleanReason(rawReason);
  if (!deps.jobs.names().includes(name)) {
    throw notFound();
  }
  const result = await deps.jobs.run(name);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'ops.job_run',
    resource: { type: 'job', id: name, tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: `Corrida manual de ${name}: ${result.status}${result.error ? ` (${result.error})` : ''}, ${result.durationMs} ms.`,
  });
  return { name, ...result };
};

/* ───────────────────────────── Ficha ampliada del negocio ───────────────────────────── */

export type CpTenantOverviewView = JsonResponse<'cpTenantOverview', 200>;
const RECENT_AUDIT = 10;

export const getTenantOverview = async (deps: CpPlatformDeps, actor: CpRequestContext, tenantId: string): Promise<CpTenantOverviewView> => {
  requireScope(actor, 'tenant:read', { kind: 'tenant', tenantId });
  if ((await deps.tenants.get(tenantId)) === null) {
    throw notFound();
  }
  const [data, billing, audit] = await Promise.all([
    deps.tenantOverview.read(tenantId),
    deps.billing.overview(tenantId),
    deps.audit.list({ tenantId }, null, RECENT_AUDIT),
  ]);
  return {
    tenantId,
    channels: data.channels.map((channel) => ({
      type: channel.type,
      status: channel.status,
      statusReason: channel.statusReason === 'token_expired' || channel.statusReason === 'permission_revoked' || channel.statusReason === 'provider_error' ? channel.statusReason : null,
      connectedAt: channel.connectedAt.toISOString(),
      lastSyncAt: iso(channel.lastSyncAt),
    })),
    store: { status: data.storeStatus },
    integrations: data.integrations.map((item) => ({ provider: item.provider, status: item.status, lastErrorCode: item.lastErrorCode, lastSyncAt: iso(item.lastSyncAt) })),
    usage: { limits: { ...billing.limits }, used: { ...billing.usage } },
    recentAudit: audit.slice(0, RECENT_AUDIT).map((entry) => ({ id: entry.id, at: entry.at.toISOString(), action: entry.action, summary: entry.summary })),
  };
};

/* ───────────────────────────── Privacidad (Ley 1581) ───────────────────────────── */

export type CpPrivacyView = JsonResponse<'cpPrivacyCreate', 201>;

const toPrivacyView = (record: PrivacyRequestRecord, tenantName: string, now: Date): CpPrivacyView => ({
  id: record.id,
  tenantId: record.tenantId,
  tenantName,
  kind: record.kind,
  status: record.status,
  channel: record.channel,
  reference: record.reference,
  receivedAt: record.receivedAt.toISOString(),
  dueAt: record.dueAt.toISOString(),
  overdue: record.status === 'pending' && record.dueAt.getTime() < now.getTime(),
  attendedAt: iso(record.attendedAt),
  attendedByRole: record.attendedBy?.role ?? null,
  outcome: record.status === 'pending' ? null : record.status,
  evidence: record.evidence,
});

export const listPrivacy = async (deps: CpPlatformDeps, actor: CpRequestContext, filter: { status: PrivacyStatus | null; tenantId: string | null }): Promise<CpPrivacyView[]> => {
  requireScope(actor, 'privacy:read', { kind: 'global' });
  const now = deps.clock.now();
  const name = nameResolver(deps);
  const items = await deps.privacy.list(filter, PRIVACY_POLICY.maxListed);
  return Promise.all(items.map(async (item) => toPrivacyView(item, await name(item.tenantId), now)));
};

export const createPrivacy = async (
  deps: CpPlatformDeps,
  actor: CpRequestContext,
  input: { tenantId: string; kind: PrivacyKind; channel: PrivacyChannel; reference: string; receivedAt?: Date },
  origin: RequestOrigin,
): Promise<CpPrivacyView> => {
  requireScope(actor, 'privacy:write', { kind: 'tenant', tenantId: input.tenantId });
  const now = deps.clock.now();
  const reference = input.reference.trim();
  const receivedAt = input.receivedAt ?? now;
  const problems: Array<{ field: string; error: string }> = [];
  if (reference.length < PRIVACY_POLICY.referenceMin || reference.length > PRIVACY_POLICY.referenceMax) {
    problems.push({ field: 'reference', error: `La referencia tiene de ${PRIVACY_POLICY.referenceMin} a ${PRIVACY_POLICY.referenceMax} caracteres.` });
  } else if (looksLikePersonalData(reference)) {
    problems.push({ field: 'reference', error: 'Escribe solo un número de caso o referencia interna, sin correos, teléfonos ni documentos.' });
  }
  if (receivedAt.getTime() > now.getTime() + 60_000 || receivedAt.getTime() < now.getTime() - PRIVACY_POLICY.maxBackdateDays * DAY_MS) {
    problems.push({ field: 'receivedAt', error: `La fecha no puede ser futura ni de hace más de ${PRIVACY_POLICY.maxBackdateDays} días.` });
  }
  failWith(problems);
  const tenant = await deps.tenants.get(input.tenantId);
  if (tenant === null) {
    throw notFound();
  }
  const record: PrivacyRequestRecord = {
    id: newId('prv'),
    tenantId: input.tenantId,
    kind: input.kind,
    channel: input.channel,
    reference,
    receivedAt,
    dueAt: dueDateOf(receivedAt),
    status: 'pending',
    attendedAt: null,
    attendedBy: null,
    evidence: null,
    createdAt: now,
  };
  await deps.privacy.insert(record);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'privacy.create',
    resource: { type: 'privacy_request', id: record.id, tenantId: record.tenantId },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Solicitud de ${record.kind === 'erasure' ? 'supresión' : 'exportación'} registrada (${record.channel}); vence ${record.dueAt.toISOString().slice(0, 10)}.`,
  });
  return toPrivacyView(record, tenant.name, now);
};

export const attendPrivacy = async (
  deps: CpPlatformDeps,
  actor: CpRequestContext,
  id: string,
  input: { outcome: 'done' | 'rejected'; evidence: string },
  origin: RequestOrigin,
): Promise<CpPrivacyView> => {
  const record = await deps.privacy.get(id);
  if (record === null) {
    throw notFound();
  }
  requireScope(actor, 'privacy:write', { kind: 'tenant', tenantId: record.tenantId });
  const evidence = input.evidence.trim();
  if (evidence.length < PRIVACY_POLICY.evidenceMin || evidence.length > PRIVACY_POLICY.evidenceMax) {
    throw validationFailed([{ field: 'evidence', error: `La evidencia tiene de ${PRIVACY_POLICY.evidenceMin} a ${PRIVACY_POLICY.evidenceMax} caracteres.` }]);
  }
  if (looksLikePersonalData(evidence)) {
    throw validationFailed([{ field: 'evidence', error: 'Describe lo que se hizo sin correos, teléfonos ni documentos de personas.' }]);
  }
  const now = deps.clock.now();
  const attendedBy = actorOf(actor);
  if (!(await deps.privacy.close(id, { status: input.outcome, attendedAt: now, attendedBy, evidence }))) {
    throw requestAlreadyClosed();
  }
  await recordAudit(deps, {
    actor: attendedBy,
    action: 'privacy.attend',
    resource: { type: 'privacy_request', id, tenantId: record.tenantId },
    origin,
    impersonationId: null,
    reason: evidence,
    summary: `Solicitud de ${record.kind === 'erasure' ? 'supresión' : 'exportación'} ${input.outcome === 'done' ? 'atendida' : 'rechazada'}${now.getTime() > record.dueAt.getTime() ? ' fuera del plazo legal' : ' dentro del plazo legal'}.`,
  });
  const closed = await deps.privacy.get(id);
  return toPrivacyView(closed ?? record, (await nameResolver(deps)(record.tenantId)), now);
};

/* ───────────────────────────── Soporte ───────────────────────────── */

export type CpSupportView = JsonResponse<'cpSupportCreate', 201>;

const toSupportView = (record: SupportTicketRecord, tenantName: string | null): CpSupportView => ({
  id: record.id,
  tenantId: record.tenantId,
  tenantName,
  kind: record.kind,
  subject: record.subject,
  summary: record.summary,
  priority: record.priority,
  status: record.status,
  assigneeId: record.assignee?.accountId ?? null,
  assigneeLabel: record.assignee?.label ?? null,
  resolution: record.resolution,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
  version: record.version,
});

const assigneeLabelOf = (actor: CpRequestContext): string => actor.account.fullName.trim().slice(0, 80) || actor.account.role;

export const listSupport = async (deps: CpPlatformDeps, actor: CpRequestContext, status: SupportStatus | null): Promise<CpSupportView[]> => {
  requireScope(actor, 'support:read', { kind: 'global' });
  const name = nameResolver(deps);
  const items = await deps.support.list(status, SUPPORT_POLICY.maxListed);
  return Promise.all(items.map(async (item) => toSupportView(item, item.tenantId ? await name(item.tenantId) : null)));
};

export const createSupport = async (
  deps: CpPlatformDeps,
  actor: CpRequestContext,
  input: { tenantId?: string | null; kind: SupportKind; subject: string; summary: string; priority: SupportPriority },
  origin: RequestOrigin,
): Promise<CpSupportView> => {
  const tenantId = input.tenantId ?? null;
  requireScope(actor, 'support:write', tenantId === null ? { kind: 'global' } : { kind: 'tenant', tenantId });
  const subject = input.subject.trim();
  const summary = input.summary.trim();
  const problems: Array<{ field: string; error: string }> = [];
  if (subject.length < SUPPORT_POLICY.subjectMin || subject.length > SUPPORT_POLICY.subjectMax) {
    problems.push({ field: 'subject', error: `El asunto tiene de ${SUPPORT_POLICY.subjectMin} a ${SUPPORT_POLICY.subjectMax} caracteres.` });
  }
  if (summary.length < SUPPORT_POLICY.summaryMin || summary.length > SUPPORT_POLICY.summaryMax) {
    problems.push({ field: 'summary', error: `El resumen tiene de ${SUPPORT_POLICY.summaryMin} a ${SUPPORT_POLICY.summaryMax} caracteres.` });
  }
  if (looksLikePersonalData(subject) || looksLikePersonalData(summary)) {
    problems.push({ field: 'summary', error: 'No escribas correos, teléfonos ni documentos de personas: usa una referencia del caso.' });
  }
  failWith(problems);
  const tenantName = tenantId === null ? null : ((await deps.tenants.get(tenantId))?.name ?? null);
  if (tenantId !== null && tenantName === null) {
    throw notFound();
  }
  if ((await deps.support.count()) >= SUPPORT_POLICY.maxTickets) {
    throw validationFailed([{ field: 'summary', error: 'La cola llegó al máximo de solicitudes; resuelve y archiva las antiguas.' }]);
  }
  const now = deps.clock.now();
  const record: SupportTicketRecord = {
    id: newId('sup'),
    tenantId,
    kind: input.kind,
    subject,
    summary,
    priority: input.priority,
    status: 'open',
    assignee: null,
    resolution: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  await deps.support.insert(record);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'support.create',
    resource: { type: 'support_ticket', id: record.id, tenantId },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Solicitud de soporte registrada (${record.kind}, prioridad ${record.priority}).`,
  });
  return toSupportView(record, tenantName);
};

export const updateSupport = async (
  deps: CpPlatformDeps,
  actor: CpRequestContext,
  id: string,
  expectedVersion: number,
  input: { status: SupportStatus; assignToMe?: boolean; resolution?: string },
  origin: RequestOrigin,
): Promise<CpSupportView> => {
  const current = await deps.support.get(id);
  if (current === null) {
    throw notFound();
  }
  requireScope(actor, 'support:write', current.tenantId === null ? { kind: 'global' } : { kind: 'tenant', tenantId: current.tenantId });
  assertVersion(current.version, expectedVersion);
  const resolution = input.resolution?.trim() ?? null;
  if (input.status === 'resolved') {
    if (resolution === null || resolution.length < SUPPORT_POLICY.resolutionMin || resolution.length > SUPPORT_POLICY.resolutionMax) {
      throw validationFailed([{ field: 'resolution', error: `Para resolver escribe una nota de ${SUPPORT_POLICY.resolutionMin} a ${SUPPORT_POLICY.resolutionMax} caracteres.` }]);
    }
    if (looksLikePersonalData(resolution)) {
      throw validationFailed([{ field: 'resolution', error: 'La nota no puede incluir correos, teléfonos ni documentos de personas.' }]);
    }
  }
  const assignee = input.assignToMe === undefined ? current.assignee : input.assignToMe ? { accountId: actor.account.id, label: assigneeLabelOf(actor) } : null;
  const next: SupportTicketRecord = {
    ...current,
    status: input.status,
    assignee,
    resolution: input.status === 'resolved' ? resolution : null,
    version: current.version + 1,
    updatedAt: deps.clock.now(),
  };
  if ((await deps.support.save(next, expectedVersion)) === 'conflict') {
    throw versionConflict();
  }
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'support.update',
    resource: { type: 'support_ticket', id, tenantId: current.tenantId },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Solicitud ${current.status} → ${next.status}; responsable ${next.assignee ? 'asignado' : 'sin asignar'}.`,
  });
  return toSupportView(next, next.tenantId ? await nameResolver(deps)(next.tenantId) : null);
};

/* ───────────────────────────── Abuso ───────────────────────────── */

export type CpAbuseBlockView = JsonResponse<'cpAbuseBlockCreate', 201>;
export type CpAbuseView = JsonResponse<'cpAbuseOverview', 200>;

const toBlockView = (record: AbuseBlockRecord, now: Date): CpAbuseBlockView => ({
  id: record.id,
  subjectId: record.subjectId,
  reason: record.reason,
  createdAt: record.createdAt.toISOString(),
  expiresAt: record.expiresAt.toISOString(),
  releasedAt: iso(record.releasedAt),
  active: isBlockActive(record, now),
});

export const getAbuse = async (deps: CpPlatformDeps, actor: CpRequestContext): Promise<CpAbuseView> => {
  requireScope(actor, 'abuse:read', { kind: 'global' });
  const now = deps.clock.now();
  const since = new Date(now.getTime() - ABUSE_POLICY.windowHours * 3_600_000);
  const [counters, blocks] = await Promise.all([deps.abuse.counters(since), deps.abuse.blocks(since)]);
  const activeBySubject = new Map(blocks.filter((block) => isBlockActive(block, now)).map((block) => [block.subjectId, block]));
  const name = nameResolver(deps);
  const flagged = counters
    .filter((item) => item.rateLimited >= ABUSE_POLICY.rateLimitedThreshold || item.authFailures >= ABUSE_POLICY.authFailuresThreshold)
    .sort((a, b) => b.rateLimited + b.authFailures - (a.rateLimited + a.authFailures))
    .slice(0, ABUSE_POLICY.maxListed);
  const subjects = await Promise.all(
    flagged.map(async (item) => {
      const block = item.kind === 'ip' ? activeBySubject.get(item.subjectId) : undefined;
      return {
        id: item.subjectId,
        kind: item.kind,
        tenantId: item.tenantId,
        tenantName: item.tenantId ? await name(item.tenantId) : null,
        rateLimited: item.rateLimited,
        authFailures: item.authFailures,
        lastAt: item.lastAt.toISOString(),
        block: block ? toBlockView(block, now) : null,
      };
    }),
  );
  return {
    windowHours: ABUSE_POLICY.windowHours,
    thresholds: { rateLimited: ABUSE_POLICY.rateLimitedThreshold, authFailures: ABUSE_POLICY.authFailuresThreshold },
    subjects,
    blocks: blocks.map((block) => toBlockView(block, now)),
  };
};

export const createAbuseBlock = async (
  deps: CpPlatformDeps,
  actor: CpRequestContext,
  input: { subjectId: string; minutes: number; reason: string },
  origin: RequestOrigin,
): Promise<CpAbuseBlockView> => {
  requireScope(actor, 'abuse:block', { kind: 'global' });
  const reason = cleanReason(input.reason);
  if (!Number.isInteger(input.minutes) || input.minutes < ABUSE_POLICY.minBlockMinutes || input.minutes > ABUSE_POLICY.maxBlockMinutes) {
    throw validationFailed([{ field: 'minutes', error: `El bloqueo dura de ${ABUSE_POLICY.minBlockMinutes} minutos a ${ABUSE_POLICY.maxBlockMinutes / 1440} días.` }]);
  }
  const now = deps.clock.now();
  if ((await deps.abuse.findActiveBlock(input.subjectId, now)) !== null) {
    throw blockExists('Ese origen ya tiene un bloqueo vigente.');
  }
  if ((await deps.abuse.countActiveBlocks(now)) >= ABUSE_POLICY.maxActiveBlocks) {
    throw blockExists(`Ya hay ${ABUSE_POLICY.maxActiveBlocks} bloqueos vigentes: libera alguno antes de crear otro.`);
  }
  const record: AbuseBlockRecord = {
    id: newId('blk'),
    subjectId: input.subjectId,
    reason,
    createdBy: actorOf(actor),
    createdAt: now,
    expiresAt: new Date(now.getTime() + input.minutes * 60_000),
    releasedAt: null,
  };
  await deps.abuse.insertBlock(record);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'abuse.block',
    resource: { type: 'abuse_block', id: record.id, tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: `Origen ${record.subjectId.slice(0, 8)}… bloqueado ${input.minutes} minutos.`,
  });
  return toBlockView(record, now);
};

export const releaseAbuseBlock = async (deps: CpPlatformDeps, actor: CpRequestContext, id: string, rawReason: string, origin: RequestOrigin): Promise<CpAbuseBlockView> => {
  requireScope(actor, 'abuse:block', { kind: 'global' });
  const reason = cleanReason(rawReason);
  const record = await deps.abuse.getBlock(id);
  if (record === null) {
    throw notFound();
  }
  const now = deps.clock.now();
  if (!(await deps.abuse.releaseBlock(id, now))) {
    throw blockNotActive();
  }
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'abuse.release',
    resource: { type: 'abuse_block', id, tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: `Bloqueo del origen ${record.subjectId.slice(0, 8)}… liberado antes de vencer.`,
  });
  return toBlockView({ ...record, releasedAt: now }, now);
};

