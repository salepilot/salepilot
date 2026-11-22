import { z } from 'zod';
import { cpPermissionSchema, cpRoleSchema } from '@salepilot/auth-rbac';

/** Todo input externo se valida con Zod, también lo que el contrato ya tipa: el contrato es un acuerdo, no una garantía. */
export const cpAccountSchema = z.object({
  id: z.string().min(1),
  email: z.string().min(1),
  fullName: z.string(),
  role: cpRoleSchema,
  permissions: z.array(cpPermissionSchema),
  mfaEnabled: z.boolean(),
  /** Sin TOTP y con la ventana de alta vigente (tras un reset de MFA). Opcional en el contrato; el servidor lo envía. */
  mfaEnrollmentOpen: z.boolean().optional(),
  /** Códigos de recuperación sin usar. Con 3 o menos la UI sugiere regenerarlos. */
  recoveryCodesRemaining: z.number().int().min(0).optional(),
});
export type CpAccount = z.infer<typeof cpAccountSchema>;

export const cpSessionSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  account: cpAccountSchema,
});
export type CpSession = z.infer<typeof cpSessionSchema>;

/** `verify`: la cuenta tiene TOTP. `enroll`: no lo tiene y su ventana de alta sigue abierta (el reto solo sirve para el alta). */
export const CP_MFA_STATUSES = ['verify', 'enroll'] as const;
export type CpMfaStatus = (typeof CP_MFA_STATUSES)[number];

export const cpLoginResponseSchema = z.object({
  mfaToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  mfaStatus: z.enum(CP_MFA_STATUSES),
});
export type CpLoginResponse = z.infer<typeof cpLoginResponseSchema>;

/** `cpAuthMfaVerify`: sesión más los códigos de recuperación que quedan tras este acceso. */
export const cpMfaVerifySessionSchema = cpSessionSchema.extend({
  recoveryCodesRemaining: z.number().int().min(0),
});
export type CpMfaVerifySession = z.infer<typeof cpMfaVerifySessionSchema>;

/** Solo se acepta una dirección `otpauth://`: nunca un `javascript:` ni otro esquema en el enlace del alta. */
const OTPAUTH_PREFIX = 'otpauth://';
/** Secreto TOTP en base32 (RFC 4648, sin relleno o con él). */
const BASE32_PATTERN = /^[A-Z2-7]+=*$/;

export const cpMfaEnrollmentSchema = z.object({
  secret: z.string().min(16).max(128).regex(BASE32_PATTERN),
  otpauthUri: z.string().startsWith(OTPAUTH_PREFIX).max(2048),
  expiresIn: z.number().int().min(0),
});
export type CpMfaEnrollment = z.infer<typeof cpMfaEnrollmentSchema>;

/**
 * PROPUESTA (ajustable): con 3 o menos códigos de recuperación la UI avisa (inicio, seguridad de la cuenta y Cuentas).
 * Espejo de `CP_POLICY.recoveryCodesLowThreshold` del servidor (docs/backend/decisiones.md, «alta y recuperación de MFA»).
 */
export const RECOVERY_CODES_LOW_THRESHOLD = 3;

/** Códigos de un solo uso `XXXXX-XXXXX` (Crockford base32). Se muestran una vez y nunca se guardan en el navegador. */
export const RECOVERY_CODE_PATTERN = /^[0-9A-Z]{5}-[0-9A-Z]{5}$/;
export const cpRecoveryCodesSchema = z.object({
  recoveryCodes: z.array(z.string().regex(RECOVERY_CODE_PATTERN)).min(1).max(50),
});
export type CpRecoveryCodes = z.infer<typeof cpRecoveryCodesSchema>;

/** `cpAuthMfaEnrollConfirm`: sesión abierta y los códigos de recuperación (solo esta vez). */
export const cpMfaEnrolledSessionSchema = cpSessionSchema.extend(cpRecoveryCodesSchema.shape);
export type CpMfaEnrolledSession = z.infer<typeof cpMfaEnrolledSessionSchema>;

/** `cpAccountsList`: cuentas del Control Plane (solo `cprole:manage`). */
export const cpAccountListSchema = z.object({ items: z.array(cpAccountSchema) });
export type CpAccountList = z.infer<typeof cpAccountListSchema>;
