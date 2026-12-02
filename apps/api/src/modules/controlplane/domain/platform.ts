/**
 * Reglas de la administración de la plataforma: planes, privacidad, soporte y abuso. Todo valor marcado PROPUESTA es
 * ajustable aquí y se registra en `docs/backend/decisiones.md` («Control Plane — administración de la plataforma»).
 */
import type { FieldProblem } from './commercial.js';

/* ───────────────────────────── Planes ───────────────────────────── */

export const PLAN_KEYS = ['plan_free', 'plan_pro', 'plan_business'] as const;
export type PlanKey = (typeof PLAN_KEYS)[number];

export const PLANS_POLICY = {
  /** Tope de un cupo: frena un cero de más. */
  maxLimit: 1_000_000_000,
  /** Cupos que nunca pueden ser cero (un plan sin puestos no funciona). */
  minimumOne: ['seats'],
} as const;

export interface PlanEntitlementsConfig {
  limits: Record<string, number>;
  features: Record<string, boolean>;
}

export type PlansConfig = Record<PlanKey, PlanEntitlementsConfig>;

export interface PlansRecord {
  config: PlansConfig;
  /** Para `If-Match`. 1 mientras nadie lo cambió (valores del catálogo). */
  version: number;
  updatedAt: Date | null;
}

const sameKeys = (actual: readonly string[], expected: readonly string[]): boolean =>
  actual.length === expected.length && expected.every((key) => actual.includes(key));

/**
 * Reglas de los planes: mismas claves que el catálogo, enteros entre 0 y el tope, Gratuito ≤ Pro ≤ Business en cada cupo y
 * las funciones de Pro dentro de las de Business (un plan superior nunca pierde lo que tiene el inferior de pago).
 * `defaults` solo aporta las claves válidas.
 */
export const plansProblems = (next: PlansConfig, defaults: PlansConfig): FieldProblem[] => {
  const problems: FieldProblem[] = [];
  for (const planId of PLAN_KEYS) {
    const plan = next[planId];
    const base = defaults[planId];
    if (!sameKeys(Object.keys(plan.limits), Object.keys(base.limits))) {
      problems.push({ field: `plans.${planId}.limits`, error: 'Envía exactamente los mismos cupos del catálogo.' });
      continue;
    }
    if (!sameKeys(Object.keys(plan.features), Object.keys(base.features))) {
      problems.push({ field: `plans.${planId}.features`, error: 'Envía exactamente las mismas funciones del catálogo.' });
      continue;
    }
    for (const [key, value] of Object.entries(plan.limits)) {
      const minimum = PLANS_POLICY.minimumOne.some((name) => name === key) ? 1 : 0;
      if (!Number.isInteger(value) || value < minimum || value > PLANS_POLICY.maxLimit) {
        problems.push({ field: `plans.${planId}.limits.${key}`, error: `Usa un entero entre ${minimum} y ${PLANS_POLICY.maxLimit}.` });
      }
    }
  }
  if (problems.length > 0) {
    return problems;
  }
  for (const key of Object.keys(defaults.plan_free.limits)) {
    const free = next.plan_free.limits[key] ?? 0;
    const pro = next.plan_pro.limits[key] ?? 0;
    const business = next.plan_business.limits[key] ?? 0;
    if (pro > business) {
      problems.push({ field: `plans.plan_pro.limits.${key}`, error: 'Pro no puede superar a Business.' });
    } else if (free > pro) {
      problems.push({ field: `plans.plan_free.limits.${key}`, error: 'Gratuito no puede superar a Pro.' });
    }
  }
  for (const key of Object.keys(defaults.plan_free.features)) {
    if (next.plan_pro.features[key] === true && next.plan_business.features[key] !== true) {
      problems.push({ field: `plans.plan_business.features.${key}`, error: 'Business debe incluir toda función que tenga Pro.' });
    }
  }
  return problems;
};

export interface PlanImpact {
  planId: PlanKey;
  kind: 'limit' | 'feature';
  key: string;
  from: number | boolean;
  to: number | boolean;
  /** Negocios del plan que hoy superan el nuevo cupo (cupo) o que tienen el plan y perderían la función (función). */
  affectedTenants: number;
}

/** Cambios que pueden afectar a negocios existentes: un cupo que baja o una función que se apaga. */
export const riskyChanges = (before: PlansConfig, after: PlansConfig): Array<Omit<PlanImpact, 'affectedTenants'>> => {
  const changes: Array<Omit<PlanImpact, 'affectedTenants'>> = [];
  for (const planId of PLAN_KEYS) {
    for (const [key, to] of Object.entries(after[planId].limits)) {
      const from = before[planId].limits[key] ?? to;
      if (to < from) changes.push({ planId, kind: 'limit', key, from, to });
    }
    for (const [key, to] of Object.entries(after[planId].features)) {
      const from = before[planId].features[key] ?? to;
      if (from && !to) changes.push({ planId, kind: 'feature', key, from, to });
    }
  }
  return changes;
};

/* ───────────────────────────── Privacidad (Ley 1581) ───────────────────────────── */

export const PRIVACY_POLICY = {
  /** Reclamos: 15 días hábiles (art. 15 de la Ley 1581). */
  businessDays: 15,
  /** No se registra una solicitud recibida hace más de este tiempo (probablemente un error de fecha). */
  maxBackdateDays: 60,
  evidenceMin: 10,
  evidenceMax: 500,
  referenceMin: 3,
  referenceMax: 120,
  maxListed: 200,
} as const;

/**
 * Festivos de Colombia. PROPUESTA (ajustable): se actualiza una vez al año; si el año no está aquí solo se saltan los fines de
 * semana (el plazo resulta más corto que el legal por exceso de cuidado: nunca más largo).
 */
export const CO_HOLIDAYS: readonly string[] = [
  '2026-12-08', '2026-12-25',
  '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10', '2027-05-31',
  '2027-06-07', '2027-07-05', '2027-07-20', '2027-08-07', '2027-08-16', '2027-10-18', '2027-11-01', '2027-11-15',
  '2027-12-08', '2027-12-25',
  '2028-01-01', '2028-01-10',
];

const BOGOTA_OFFSET_MS = -5 * 3_600_000;
const DAY_MS = 86_400_000;

/** Fecha de Bogotá (AAAA-MM-DD) de un instante. */
const bogotaDay = (date: Date): string => new Date(date.getTime() + BOGOTA_OFFSET_MS).toISOString().slice(0, 10);

const isBusinessDay = (day: string, holidays: readonly string[]): boolean => {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.includes(day);
};

/**
 * Fecha límite: cuenta `businessDays` días hábiles (lunes a viernes sin festivos, hora de Bogotá) desde el día siguiente a la
 * recepción y vence al final de ese día (23:59:59 de Bogotá). Devuelve un instante UTC.
 */
export const dueDateOf = (receivedAt: Date, businessDays: number = PRIVACY_POLICY.businessDays, holidays: readonly string[] = CO_HOLIDAYS): Date => {
  let cursor = new Date(`${bogotaDay(receivedAt)}T12:00:00Z`);
  let counted = 0;
  while (counted < businessDays) {
    cursor = new Date(cursor.getTime() + DAY_MS);
    if (isBusinessDay(cursor.toISOString().slice(0, 10), holidays)) {
      counted += 1;
    }
  }
  return new Date(Date.parse(`${cursor.toISOString().slice(0, 10)}T23:59:59Z`) - BOGOTA_OFFSET_MS);
};

export type PrivacyKind = 'erasure' | 'export';
export type PrivacyStatus = 'pending' | 'done' | 'rejected';
export type PrivacyChannel = 'email' | 'support' | 'panel';

export interface PrivacyRequestRecord {
  id: string;
  tenantId: string;
  kind: PrivacyKind;
  channel: PrivacyChannel;
  reference: string;
  receivedAt: Date;
  dueAt: Date;
  status: PrivacyStatus;
  attendedAt: Date | null;
  attendedBy: { accountId: string; role: string } | null;
  evidence: string | null;
  createdAt: Date;
}

/* ───────────────────────────── Soporte ───────────────────────────── */

export const SUPPORT_POLICY = {
  maxTickets: 5000,
  maxListed: 200,
  subjectMin: 3,
  subjectMax: 120,
  summaryMin: 10,
  summaryMax: 1000,
  resolutionMin: 10,
  resolutionMax: 500,
} as const;

export type SupportStatus = 'open' | 'in_progress' | 'waiting' | 'resolved';
export type SupportKind = 'petition' | 'complaint' | 'claim' | 'suggestion' | 'support';
export type SupportPriority = 'low' | 'normal' | 'high';

export interface SupportTicketRecord {
  id: string;
  tenantId: string | null;
  kind: SupportKind;
  subject: string;
  summary: string;
  priority: SupportPriority;
  status: SupportStatus;
  assignee: { accountId: string; label: string } | null;
  resolution: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * El resumen se escribe sin datos de contacto ni documentos: rechaza correos, teléfonos largos y secuencias que parecen
 * cédulas o NIT. Es una ayuda, no una garantía: la regla de fondo es no escribir datos personales de clientes finales.
 */
export const looksLikePersonalData = (text: string): boolean => /[\w.+-]+@[\w-]+\.[\w.]+/.test(text) || /\d(?:[\s.]?\d){6,}/.test(text);

/* ───────────────────────────── Abuso ───────────────────────────── */

export const ABUSE_POLICY = {
  /** Ventana que muestra la pantalla. */
  windowHours: 24,
  /** Umbrales para listar un origen o un negocio. PROPUESTA (ajustable). */
  rateLimitedThreshold: 5,
  authFailuresThreshold: 8,
  minBlockMinutes: 5,
  maxBlockMinutes: 7 * 24 * 60,
  /** Bloqueos vigentes a la vez (un volcado de bloqueos no debe frenar al servicio). */
  maxActiveBlocks: 200,
  /** Cuánto se reutiliza la lista de bloqueos en memoria. */
  blockCacheMs: 5_000,
  /** Largo del resumen del origen. */
  subjectIdLength: 24,
  retentionDays: 3,
  maxListed: 100,
} as const;

export interface AbuseBlockRecord {
  id: string;
  subjectId: string;
  reason: string;
  createdBy: { accountId: string; role: string };
  createdAt: Date;
  expiresAt: Date;
  releasedAt: Date | null;
}

export const isBlockActive = (block: Pick<AbuseBlockRecord, 'expiresAt' | 'releasedAt'>, now: Date): boolean =>
  block.releasedAt === null && block.expiresAt.getTime() > now.getTime();

export type AbuseEventKind = 'rate_limited' | 'auth_failed';

export interface AbuseCounter {
  subjectId: string;
  kind: 'ip' | 'tenant';
  tenantId: string | null;
  rateLimited: number;
  authFailures: number;
  lastAt: Date;
}
