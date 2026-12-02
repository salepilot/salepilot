import type { LimitKey } from './catalog.js';

/**
 * Ajustes manuales desde el Control Plane. PROPUESTA (ajustable): valores de límite y de duración; el servidor valida siempre.
 * Prórroga de la prueba: el cliente no puede pedirla (decisión 2026-10-29); solo soporte, acotada y registrada.
 */
export const BILLING_ADMIN_POLICY = {
  maxTrialExtensions: 3,
  maxTrialExtensionDays: 14,
  /** Un plan asignado a mano dura como máximo un año; al vencer, el negocio vuelve a solo lectura. */
  maxManualPeriodDays: 365,
  /** Cupos extra: duración máxima y cantidad de vigentes por negocio. */
  maxGrantDays: 366,
  maxActiveGrants: 10,
} as const;

export interface QuotaGrantRecord {
  id: string;
  tenantId: string;
  limitKey: LimitKey;
  extra: number;
  expiresAt: Date;
  reason: string;
  grantedByRole: string;
  createdAt: Date;
  revokedAt: Date | null;
}

export const isGrantActive = (grant: QuotaGrantRecord, now: Date): boolean => grant.revokedAt === null && grant.expiresAt.getTime() > now.getTime();
