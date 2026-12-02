import { z } from 'zod';

/** Acciones que el servidor registra en el Audit Log. El filtro solo ofrece estas: una desconocida no filtra. */
export const AUDIT_ACTIONS = [
  'auth.login',
  'auth.logout',
  'auth.refresh_reuse',
  'cp_account.role_set',
  'tenant.suspend',
  'tenant.activate',
  'user.role_change',
  'user.invite',
  'user.reset_access',
  'impersonation.start',
  'impersonation.end',
  'flag.set',
  'sandbox.scenarios_set',
  'design.publish',
  'design.rollback',
  'impersonation.handoff',
  'impersonation.open',
  'pricing.set',
  'promotion.create',
  'promotion.update',
  'promotion.deactivate',
  'banner.create',
  'banner.update',
  'banner.deactivate',
  'billing.trial_extend',
  'billing.plan_set',
  'billing.quota_grant',
  'billing.quota_revoke',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditFilters {
  action: AuditAction | '';
  tenantId: string;
  /** `AAAA-MM-DD` en la hora de Bogotá. */
  from: string;
  to: string;
}

export const AUDIT_PARAM = { action: 'action', tenantId: 'tenant', from: 'from', to: 'to' } as const;
const KNOWN: readonly string[] = Object.values(AUDIT_PARAM);

const actionSchema = z.enum(AUDIT_ACTIONS);
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const tenantSchema = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);

/** Todo valor inválido de la URL vuelve a su valor por defecto: la pantalla no se rompe por un enlace manipulado. */
export const parseAuditParams = (search: URLSearchParams): AuditFilters => {
  const action = actionSchema.safeParse(search.get(AUDIT_PARAM.action));
  const tenant = tenantSchema.safeParse(search.get(AUDIT_PARAM.tenantId));
  const from = dateSchema.safeParse(search.get(AUDIT_PARAM.from));
  const to = dateSchema.safeParse(search.get(AUDIT_PARAM.to));
  return {
    action: action.success ? action.data : '',
    tenantId: tenant.success ? tenant.data : '',
    from: from.success ? from.data : '',
    to: to.success ? to.data : '',
  };
};

export const hasAuditParams = (search: URLSearchParams): boolean => KNOWN.some((key) => search.has(key));

export const toAuditSearch = (filters: AuditFilters, base: URLSearchParams = new URLSearchParams()): URLSearchParams => {
  const search = new URLSearchParams(base);
  for (const key of KNOWN) search.delete(key);
  if (filters.action !== '') search.set(AUDIT_PARAM.action, filters.action);
  if (filters.tenantId !== '') search.set(AUDIT_PARAM.tenantId, filters.tenantId);
  if (filters.from !== '') search.set(AUDIT_PARAM.from, filters.from);
  if (filters.to !== '') search.set(AUDIT_PARAM.to, filters.to);
  return search;
};
