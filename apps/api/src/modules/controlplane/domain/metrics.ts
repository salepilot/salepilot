/**
 * Métricas globales del Control Plane. Solo agregados (conteos y tasas): ningún identificador ni correo de personas
 * sale de este módulo (Ley 1581, minimización). Las definiciones son PROPUESTA (ajustable) y están registradas en
 * `docs/backend/decisiones.md`, «Control Plane, fase 4».
 */
export const CP_METRICS_POLICY = {
  /** Rango máximo que se puede pedir (días, ambos extremos incluidos). */
  maxRangeDays: 366,
  /** Ventana del usuario activo mensual: los N días que terminan en `to`. */
  monthlyWindowDays: 30,
  /** Los días se cortan en la hora de Bogotá (UTC-5, sin horario de verano). */
  utcOffsetHours: -5,
  timeZone: 'America/Bogota',
} as const;

export type CpTenantStatus = 'active' | 'trial' | 'suspended';
export type CpHealth = 'ok' | 'degraded' | 'down';

/** Ventana de tiempo `[start, end)` en instantes UTC. */
export interface TimeWindow {
  start: Date;
  end: Date;
}

export interface MetricsFilter {
  tenantId: string | null;
  status: CpTenantStatus | null;
}

export interface DailyCount {
  /** Día de Bogotá, `YYYY-MM-DD`. */
  date: string;
  count: number;
}

/**
 * Estado que ve el Control Plane: `suspended` si el negocio tiene una suspensión explícita; si no, `trial` o `active`
 * según su suscripción. PROPUESTA (ajustable): sin suscripción, `trialing` y `trial_expired` cuentan como prueba; el
 * resto (`active`, `past_due`, `canceled`) como activo. Un pago vencido no suspende: solo la plataforma suspende.
 */
export const tenantStatusOf = (suspended: boolean, subscriptionStatus: string | null): CpTenantStatus => {
  if (suspended) {
    return 'suspended';
  }
  return subscriptionStatus === null || subscriptionStatus === 'trialing' || subscriptionStatus === 'trial_expired' ? 'trial' : 'active';
};


const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** `true` si es una fecha de calendario real (`2026-02-30` no lo es). */
export const isCalendarDate = (value: string): boolean => {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

/** Instante UTC en que empieza el día de Bogotá `date`. */
export const startOfBogotaDay = (date: string): Date =>
  new Date(new Date(`${date}T00:00:00Z`).getTime() - CP_METRICS_POLICY.utcOffsetHours * HOUR_MS);

export const addDays = (date: string, days: number): string =>
  new Date(new Date(`${date}T00:00:00Z`).getTime() + days * DAY_MS).toISOString().slice(0, 10);

/** Días entre dos fechas (`to - from`). */
export const daysBetween = (from: string, to: string): number =>
  Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / DAY_MS);

/** Día de Bogotá al que pertenece el instante. */
export const bogotaDayOf = (instant: Date): string =>
  new Date(instant.getTime() + CP_METRICS_POLICY.utcOffsetHours * HOUR_MS).toISOString().slice(0, 10);

/** Ventana `[from 00:00, to+1 00:00)` en hora de Bogotá. */
export const windowOfDays = (from: string, to: string): TimeWindow => ({
  start: startOfBogotaDay(from),
  end: startOfBogotaDay(addDays(to, 1)),
});

/** Todos los días de `from` a `to`, ambos incluidos. */
export const eachDay = (from: string, to: string): string[] => {
  const total = daysBetween(from, to);
  return Array.from({ length: total + 1 }, (_, index) => addDays(from, index));
};
