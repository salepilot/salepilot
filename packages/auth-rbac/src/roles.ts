import { z } from 'zod';

/**
 * Roles del Control Plane. Son una audiencia distinta de los roles de tenant (`owner`, `admin`, `agent`, `viewer`):
 * un rol de tenant nunca otorga un permiso de aquí. Un rol es solo un conjunto de permisos (ver `matrix.ts`).
 */
export const CP_ROLES = ['SUPER_ADMIN', 'OPS_ADMIN', 'SUPPORT_ADMIN', 'UI_QA_ADMIN', 'DEVELOPER', 'DESIGN_ADMIN'] as const;

export const cpRoleSchema = z.enum(CP_ROLES);
export type CpRole = z.infer<typeof cpRoleSchema>;

/** Roles de tenant que NO tienen acceso al Control Plane. Se listan para negarlos de forma explícita y probada. */
export const TENANT_ROLES_WITHOUT_CP_ACCESS = ['TENANT_ADMIN', 'MEMBER'] as const;

export const isCpRole = (value: unknown): value is CpRole => cpRoleSchema.safeParse(value).success;
