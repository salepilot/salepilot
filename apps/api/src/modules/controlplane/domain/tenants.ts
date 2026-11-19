import type { CpRole } from '@salepilot/auth-rbac';
import type { CpTenantStatus } from './metrics.js';

/**
 * Política de «Negocios» del Control Plane. PROPUESTA (ajustable): valores de lista y de motivo; se cambian aquí y en
 * `api/openapi.yaml` (`CpReasonBody`, `cpTenantsList`). Registrada en `docs/backend/decisiones.md`, «fase 5».
 */
export const CP_TENANTS_POLICY = {
  defaultPageSize: 25,
  maxPageSize: 100,
  maxSearchLength: 100,
  reasonMinLength: 10,
  reasonMaxLength: 500,
  /** Pedidos que siguen en curso: la ficha advierte de ellos antes de suspender (Ley 1480). */
  openOrderStatuses: ['pending_confirmation', 'confirmed', 'preparing', 'shipped'],
} as const;

export const TENANT_SORT_FIELDS = ['name', 'createdAt', 'usersCount', 'status'] as const;
export type TenantSortField = (typeof TENANT_SORT_FIELDS)[number];
export type SortDirection = 'asc' | 'desc';

/** Suspensión explícita del negocio. Nada se borra: reactivar la limpia y el acceso vuelve. */
export interface TenantSuspension {
  at: Date;
  reason: string;
  /** Id de la cuenta del Control Plane que suspendió; solo viaja al Audit Log, nunca a la respuesta. */
  byAccountId: string;
  byRole: CpRole;
}

export interface CpTenantRecord {
  id: string;
  name: string;
  slug: string;
  /** Estado de la suscripción (`trialing`, `active`…); `null` si el negocio aún no tiene. */
  subscriptionStatus: string | null;
  plan: string;
  usersCount: number;
  openOrdersCount: number;
  ownerEmail: string | null;
  suspension: TenantSuspension | null;
  createdAt: Date;
}

export interface TenantListQuery {
  q: string | null;
  status: CpTenantStatus | null;
  sort: TenantSortField;
  dir: SortDirection;
  page: number;
  pageSize: number;
  /** `null` = alcance global; si no, solo estos negocios (cuenta limitada a negocios). */
  tenantIds: readonly string[] | null;
}

/** Orden estable de estados para ordenar por «estado». */
export const STATUS_RANK: Readonly<Record<CpTenantStatus, number>> = { active: 0, trial: 1, suspended: 2 };

/** `m***@dominio`: deja la primera letra y el dominio. Sin correo válido devuelve `null`. */
export const maskEmail = (email: string | null | undefined): string | null => {
  if (!email) {
    return null;
  }
  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) {
    return null;
  }
  return `${email.slice(0, 1)}***${email.slice(at)}`;
};
