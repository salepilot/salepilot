import type { components } from '@salepilot/contract';

export type MockPlans = components['schemas']['CpPlans'];
export type MockOps = components['schemas']['CpOpsOverview'];
export type MockPrivacy = components['schemas']['CpPrivacyRequest'];
export type MockSupport = components['schemas']['CpSupportTicket'];
export type MockAbuseBlock = components['schemas']['CpAbuseBlock'];
export type MockAbuseSubject = components['schemas']['CpAbuseSubject'];

/**
 * Base simulada de la administración de la plataforma (solo desarrollo y pruebas): planes, operación, privacidad, soporte y
 * abuso. En memoria y determinista; recargar la página la restablece. Refleja las reglas del servidor real.
 */
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const BASE_TIME = Date.parse('2026-12-01T15:00:00Z');
const at = (offsetMs: number): string => new Date(BASE_TIME + offsetMs).toISOString();

/* ───────────── Planes ───────────── */

export const LIMIT_KEYS = ['messages_month', 'channels', 'seats', 'connectors', 'ai_tokens', 'import_rows_per_job', 'bookings_month', 'booking.professionals'] as const;
export const FEATURE_KEYS = [
  'channels.instagram',
  'bot.simulator',
  'bot.simulator.ai',
  'analytics.export',
  'store.assistant',
  'assistant.citations',
  'payments.in_chat',
  'bookings',
  'bookings.recurrence',
  'bookings.waitlist',
  'bookings.deposits',
  'crm.pipeline',
  'connectors.custom_webhook',
  'integrations.shipping',
  'integrations.invoicing',
  'integrations.catalog.meta',
  'integrations.catalog.google',
] as const;

const LIMITS: Record<'plan_free' | 'plan_pro' | 'plan_business', readonly number[]> = {
  plan_free: [500, 2, 5, 1, 1_000_000, 1_000, 50, 2],
  plan_pro: [5_000, 5, 10, 5, 10_000_000, 50_000, 500, 5],
  plan_business: [25_000, 20, 20, 20, 50_000_000, 200_000, 3_000, 25],
};
const NAMES = { plan_free: 'Plan Gratuito', plan_pro: 'Plan Pro', plan_business: 'Plan Business' } as const;

const defaultPlans = (): MockPlans => ({
  plans: (['plan_free', 'plan_pro', 'plan_business'] as const).map((planId) => ({
    planId,
    name: NAMES[planId],
    limits: Object.fromEntries(LIMIT_KEYS.map((key, index) => [key, LIMITS[planId][index] ?? 0])),
    features: Object.fromEntries(FEATURE_KEYS.map((key) => [key, true])),
  })),
  version: 1,
  updatedAt: null,
  isDefault: true,
});

let plans: MockPlans = defaultPlans();
export const currentPlans = (): MockPlans => plans;
export const setPlans = (next: MockPlans): void => {
  plans = next;
};

/* ───────────── Operación ───────────── */

const JOBS: ReadonlyArray<{ name: string; status: MockOps['jobs'][number]['status']; ago: number; ms: number | null; error: string | null; summary: Record<string, number> }> = [
  { name: 'bookings-expire-offers', status: 'completed', ago: 3 * HOUR_MS, ms: 420, error: null, summary: { expired: 2, offered: 1 } },
  { name: 'bot-recover-unanswered', status: 'completed', ago: HOUR_MS, ms: 1_850, error: null, summary: { retaken: 0 } },
  { name: 'catalog-orphan-images', status: 'completed', ago: 26 * HOUR_MS, ms: 9_400, error: null, summary: { scanned: 5000, deleted: 14 } },
  { name: 'conversations-expire-media', status: 'failed', ago: 5 * HOUR_MS, ms: 2_100, error: 'storage:unavailable:503', summary: {} },
  { name: 'data-transfer-resume', status: 'skipped', ago: 20 * 60_000, ms: 0, error: null, summary: {} },
  { name: 'orders-cancel-unpaid', status: 'completed', ago: 2 * HOUR_MS, ms: 760, error: null, summary: { canceled: 3 } },
  { name: 'payments-expire-attempts', status: 'completed', ago: 2 * HOUR_MS, ms: 310, error: null, summary: { expired: 1 } },
  { name: 'payments-verify-providers', status: 'never', ago: 0, ms: null, error: null, summary: {} },
];

const seedOps = (): MockOps => ({
  generatedAt: at(0),
  jobs: JOBS.map((job) => ({
    name: job.name,
    lastRunAt: job.status === 'never' ? null : at(-job.ago),
    status: job.status,
    durationMs: job.ms,
    error: job.error,
    trigger: job.status === 'never' ? null : job.name === 'bot-recover-unanswered' ? 'manual' : 'cron',
    summary: job.summary,
  })),
  queue: { queued: 3, running: 1, failed: 0 },
  mail: { day: '2026-12-01', limit: 100, codes: 41, invitations: 9, bookings: null, used: 50, remaining: 50 },
  webhooks: {
    failures24h: 3,
    items: [
      { id: 'whf_3', provider: 'payments', at: at(-40 * 60_000), status: 401, reason: 'invalid_signature', tenantId: 'ten_0007', retryable: false },
      { id: 'whf_2', provider: 'meta', at: at(-3 * HOUR_MS), status: 503, reason: 'unavailable', tenantId: null, retryable: true },
      { id: 'whf_1', provider: 'payments', at: at(-9 * HOUR_MS), status: 400, reason: 'bad_payload', tenantId: 'ten_0012', retryable: false },
    ],
  },
});
let ops: MockOps = seedOps();
export const currentOps = (): MockOps => ops;
export const markJobRun = (name: string, status: 'completed' | 'failed' | 'skipped', durationMs: number, error: string | null): void => {
  ops = { ...ops, generatedAt: new Date().toISOString(), jobs: ops.jobs.map((job) => (job.name === name ? { ...job, lastRunAt: new Date().toISOString(), status, durationMs, error, trigger: 'manual', summary: {} } : job)) };
};
export const hasJob = (name: string): boolean => ops.jobs.some((job) => job.name === name);

/* ───────────── Privacidad ───────────── */

const seedPrivacy = (): MockPrivacy[] => [
  { id: 'prv_1', tenantId: 'ten_0003', tenantName: 'Café Andino', kind: 'erasure', status: 'pending', channel: 'email', reference: 'caso-2026-0031', receivedAt: at(-24 * DAY_MS), dueAt: at(-3 * DAY_MS), overdue: true, attendedAt: null, attendedByRole: null, outcome: null, evidence: null },
  { id: 'prv_2', tenantId: 'ten_0010', tenantName: 'Joyas Aurora', kind: 'export', status: 'pending', channel: 'panel', reference: 'caso-2026-0044', receivedAt: at(-2 * DAY_MS), dueAt: at(11 * DAY_MS), overdue: false, attendedAt: null, attendedByRole: null, outcome: null, evidence: null },
  { id: 'prv_3', tenantId: 'ten_0005', tenantName: 'Eco Muebles', kind: 'erasure', status: 'done', channel: 'support', reference: 'caso-2026-0019', receivedAt: at(-30 * DAY_MS), dueAt: at(-9 * DAY_MS), overdue: false, attendedAt: at(-14 * DAY_MS), attendedByRole: 'SUPPORT_ADMIN', outcome: 'done', evidence: 'Supresión ejecutada y verificada en producción; comprobante en el caso.' },
];
let privacy: MockPrivacy[] = seedPrivacy();
export const allPrivacy = (): readonly MockPrivacy[] => privacy;
export const findPrivacy = (id: string): MockPrivacy | undefined => privacy.find((item) => item.id === id);
export const savePrivacy = (next: MockPrivacy): MockPrivacy => {
  privacy = privacy.some((item) => item.id === next.id) ? privacy.map((item) => (item.id === next.id ? next : item)) : [next, ...privacy];
  return next;
};
export const nextPrivacyId = (): string => `prv_${privacy.length + 1}`;

/* ───────────── Soporte ───────────── */

const seedSupport = (): MockSupport[] => [
  { id: 'sup_1', tenantId: 'ten_0007', tenantName: 'Gran Ferretería Central', kind: 'claim', subject: 'Cobro duplicado de la suscripción', summary: 'El negocio reporta dos cobros en el mismo ciclo; ver el caso interno 31.', priority: 'high', status: 'open', assigneeId: null, assigneeLabel: null, resolution: null, createdAt: at(-6 * HOUR_MS), updatedAt: at(-6 * HOUR_MS), version: 1 },
  { id: 'sup_2', tenantId: null, tenantName: null, kind: 'suggestion', subject: 'Exportar el Audit Log a CSV', summary: 'Sugerencia interna: exportar el Audit Log filtrado a CSV para las revisiones mensuales.', priority: 'low', status: 'waiting', assigneeId: 'cpa_1', assigneeLabel: 'Cuenta de soporte', resolution: null, createdAt: at(-4 * DAY_MS), updatedAt: at(-2 * DAY_MS), version: 3 },
  { id: 'sup_3', tenantId: 'ten_1001', tenantName: 'Bravo Calzado', kind: 'petition', subject: 'Cambiar el correo del propietario', summary: 'Petición del propietario: pasar el acceso a otra persona del equipo con verificación.', priority: 'normal', status: 'resolved', assigneeId: 'cpa_1', assigneeLabel: 'Cuenta de soporte', resolution: 'Se verificó la identidad y se cambió el propietario según el procedimiento.', createdAt: at(-9 * DAY_MS), updatedAt: at(-7 * DAY_MS), version: 4 },
];
let support: MockSupport[] = seedSupport();
export const allSupport = (): readonly MockSupport[] => support;
export const findSupport = (id: string): MockSupport | undefined => support.find((item) => item.id === id);
export const saveSupport = (next: MockSupport): MockSupport => {
  support = support.some((item) => item.id === next.id) ? support.map((item) => (item.id === next.id ? next : item)) : [next, ...support];
  return next;
};
export const nextSupportId = (): string => `sup_${support.length + 1}`;

/* ───────────── Abuso ───────────── */

const seedSubjects = (): MockAbuseSubject[] => [
  { id: '9f2c41ab7d03e58c1a6b2f90', kind: 'ip', tenantId: null, tenantName: null, rateLimited: 24, authFailures: 0, lastAt: at(-12 * 60_000), block: null },
  { id: '3b7e0d95c2a14f68e1d07a53', kind: 'ip', tenantId: null, tenantName: null, rateLimited: 3, authFailures: 19, lastAt: at(-50 * 60_000), block: null },
  { id: 'ten_0007', kind: 'tenant', tenantId: 'ten_0007', tenantName: 'Gran Ferretería Central', rateLimited: 11, authFailures: 0, lastAt: at(-2 * HOUR_MS), block: null },
];
let subjects: MockAbuseSubject[] = seedSubjects();
let blocks: MockAbuseBlock[] = [];
const blockOf = (subjectId: string): MockAbuseBlock | null => blocks.find((block) => block.subjectId === subjectId && block.active) ?? null;
export const abuseView = (): { subjects: MockAbuseSubject[]; blocks: MockAbuseBlock[] } => ({
  subjects: subjects.map((subject) => ({ ...subject, block: blockOf(subject.id) })),
  blocks,
});
export const findBlock = (id: string): MockAbuseBlock | undefined => blocks.find((block) => block.id === id);
export const addBlock = (subjectId: string, minutes: number, reason: string): MockAbuseBlock => {
  const now = Date.now();
  const block: MockAbuseBlock = { id: `blk_${blocks.length + 1}`, subjectId, reason, createdAt: new Date(now).toISOString(), expiresAt: new Date(now + minutes * 60_000).toISOString(), releasedAt: null, active: true };
  blocks = [block, ...blocks];
  return block;
};
export const releaseBlockOf = (id: string): MockAbuseBlock | null => {
  const found = findBlock(id);
  if (!found || !found.active) return null;
  const released = { ...found, releasedAt: new Date().toISOString(), active: false };
  blocks = blocks.map((block) => (block.id === id ? released : block));
  return released;
};
export const hasActiveBlock = (subjectId: string): boolean => blockOf(subjectId) !== null;

/* ───────────── Negocios de pruebas ───────────── */

export type MockSandboxTenant = components['schemas']['CpSandboxTenant'];
const sandboxLabels = new Map<string, MockSandboxTenant['state']>([
  ['ten_1000', 'trial'],
  ['ten_1001', 'past_due'],
]);
export const sandboxStateOf = (tenantId: string): MockSandboxTenant['state'] | undefined => sandboxLabels.get(tenantId);
export const allSandboxIds = (): string[] => [...sandboxLabels.keys()];
export const setSandboxState = (tenantId: string, state: MockSandboxTenant['state']): void => {
  sandboxLabels.set(tenantId, state);
};
export const clearSandboxLabel = (tenantId: string): void => {
  sandboxLabels.delete(tenantId);
};

export const resetPlatformDb = (): void => {
  sandboxLabels.clear();
  sandboxLabels.set('ten_1000', 'trial');
  sandboxLabels.set('ten_1001', 'past_due');
  plans = defaultPlans();
  ops = seedOps();
  privacy = seedPrivacy();
  support = seedSupport();
  subjects = seedSubjects();
  blocks = [];
};
