import type {
  SubscriptionStatus,
  AccessLevel,
  TrialUrgency,
  LimitCheckResult,
  PlanFeatures,
} from './types';

/**
 * Calcula los días restantes de prueba considerando el desfase entre serverTime y el navegador.
 * El reloj del navegador NUNCA decide el acceso: el estado del servidor (status) es la fuente de verdad.
 * Esta función es pura y se utiliza EXCLUSIVAMENTE para mostrar el número de días en la UI.
 */
export function calculateRemainingDays(
  trialEndsAt: string | null | undefined,
  serverTime: string | null | undefined,
  clientTimeAtSnapshot: number = Date.now(),
  clientCurrentTime: number = Date.now()
): number {
  if (!trialEndsAt) return 0;

  const trialEndsTimestamp = Date.parse(trialEndsAt);
  if (isNaN(trialEndsTimestamp)) return 0;

  // Si no hay serverTime, usamos clientCurrentTime como fallback controlado
  const baseServerTimestamp = serverTime ? Date.parse(serverTime) : clientTimeAtSnapshot;
  const validServerTimestamp = isNaN(baseServerTimestamp) ? clientTimeAtSnapshot : baseServerTimestamp;

  // Desfase medido entre el momento en que se recibió el snapshot del servidor y el reloj del cliente
  const clientClockSkew = validServerTimestamp - clientTimeAtSnapshot;

  // Tiempo estimado actual en el servidor:
  // Reloj local actual + desfase calculado
  const estimatedServerNow = clientCurrentTime + clientClockSkew;

  const msRemaining = trialEndsTimestamp - estimatedServerNow;
  if (msRemaining <= 0) return 0;

  return Math.ceil(msRemaining / (1000 * 60 * 60 * 24));
}

/**
 * Nivel de urgencia visual para avisos de fin de prueba:
 * - normal: > 7 días
 * - notice: <= 7 días (aviso 7 días)
 * - urgent: <= 3 días (urgente 3 días)
 * - critical: <= 1 día (último día)
 */
export function getTrialUrgency(daysRemaining: number): TrialUrgency {
  if (daysRemaining <= 1) return 'critical';
  if (daysRemaining <= 3) return 'urgent';
  if (daysRemaining <= 7) return 'notice';
  return 'normal';
}

/**
 * Determina el nivel de acceso en función del estado de suscripción del servidor.
 * El servidor es la fuente de verdad.
 */
export function getAccessLevel(status: SubscriptionStatus): AccessLevel {
  switch (status) {
    case 'active':
      return 'full';
    case 'trialing':
      return 'full';
    case 'free':
      return 'limited';
    case 'past_due':
      return 'limited';
    case 'canceled':
      return 'limited';
    case 'trial_expired':
      return 'blocked';
    default:
      return 'blocked';
  }
}

/**
 * Valida un límite de consumo cuantitativo:
 * - Alerta temprana de aviso al 80% (>= 80% y < 100%)
 * - Estado alcanzado al 100% (>= 100%)
 */
export function checkUsageLimit(
  used: number,
  limit: number,
  metric = 'general'
): LimitCheckResult {
  const safeLimit = Math.max(1, limit);
  const safeUsed = Math.max(0, used);
  const percentage = Math.min(100, Math.round((safeUsed / safeLimit) * 100));
  const remaining = Math.max(0, safeLimit - safeUsed);

  return {
    metric,
    used: safeUsed,
    limit: safeLimit,
    percentage,
    remaining,
    isWarning: percentage >= 80 && percentage < 100,
    isExceeded: percentage >= 100,
  };
}

/**
 * Comprueba si una funcionalidad cualitativa está concedida en los entitlements.
 */
export function isFeatureGranted(
  features: PlanFeatures | undefined,
  featureKey: string
): boolean {
  if (!features) return false;
  return Boolean(features[featureKey]);
}

/**
 * Rutas esenciales que SIEMPRE deben estar disponibles, incluso con suscripción vencida,
 * cancelada o en mora, para garantizar que el usuario pueda pagar o llevarse sus datos.
 */
export const ESSENTIAL_ALWAYS_ALLOWED_ROUTES = [
  '/subscription',
  '/billing',
  '/catalog',
  '/contacts',
  '/leads',
  '/help',
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/ui',
];

export function isRouteAllowedUnderLimitedAccess(pathname: string): boolean {
  return ESSENTIAL_ALWAYS_ALLOWED_ROUTES.some(
    (allowed) => pathname === allowed || pathname.startsWith(`${allowed}/`)
  );
}
