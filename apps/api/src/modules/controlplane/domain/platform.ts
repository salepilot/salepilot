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
 * Festivos de Colombia calculados (Ley 51 de 1983 y Semana Santa), sin lista que caduque: fijos, trasladados al lunes siguiente
 * (Ley Emiliani) y los que dependen del Domingo de Pascua. Fuera de 2026-2045 solo se saltan los fines de semana (el plazo
 * resulta más corto que el legal por exceso de cuidado: nunca más largo).
 */
const DAY_OF_YEAR_MS = 86_400_000;

const utcDay = (year: number, month: number, day: number): Date => new Date(Date.UTC(year, month - 1, day, 12));

const addDays = (date: Date, days: number): Date => new Date(date.getTime() + days * DAY_OF_YEAR_MS);

/** Domingo de Pascua (algoritmo gregoriano de Meeus/Jones/Butcher). */
const easterSunday = (year: number): Date => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utcDay(year, month, day);
};

/** Ley Emiliani: si no cae en lunes, pasa al lunes siguiente. */
const toNextMonday = (date: Date): Date => {
  const weekday = date.getUTCDay();
  return weekday === 1 ? date : addDays(date, (8 - weekday) % 7);
};

const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

export const colombianHolidays = (year: number): string[] => {
  const easter = easterSunday(year);
  const fixed = [utcDay(year, 1, 1), utcDay(year, 5, 1), utcDay(year, 7, 20), utcDay(year, 8, 7), utcDay(year, 12, 8), utcDay(year, 12, 25)];
  const movedToMonday = [
    utcDay(year, 1, 6),
    utcDay(year, 3, 19),
    utcDay(year, 6, 29),
    utcDay(year, 8, 15),
    utcDay(year, 10, 12),
    utcDay(year, 11, 1),
    utcDay(year, 11, 11),
  ].map(toNextMonday);
  const holyWeek = [addDays(easter, -3), addDays(easter, -2)];
  const afterEaster = [43, 64, 71].map((offset) => addDays(easter, offset));
  return [...new Set([...fixed, ...movedToMonday, ...holyWeek, ...afterEaster].map(isoDay))].sort();
};

const HOLIDAYS_FIRST_YEAR = 2026;
const HOLIDAYS_LAST_YEAR = 2045;

export const CO_HOLIDAYS: readonly string[] = Array.from({ length: HOLIDAYS_LAST_YEAR - HOLIDAYS_FIRST_YEAR + 1 }, (_, index) =>
  colombianHolidays(HOLIDAYS_FIRST_YEAR + index),
).flat();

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
