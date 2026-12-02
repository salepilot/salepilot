/** Reglas de los códigos por correo (acceso y restablecer contraseña), tal como las declara `api/openapi.yaml`. */
export const OTP_POLICY = {
  codeLength: 6,
  ttlMinutes: 10,
  maxAttempts: 5,
  resendCooldownSeconds: 30,
  maxRequestsPerHour: 5,
} as const;

/**
 * Parte del tope diario de correos que solo puede gastar la recuperación de contraseña (PROPUESTA ajustable: 20 %).
 * Así una avalancha de registros o de códigos de entrada no deja a nadie sin poder recuperar su cuenta.
 */
export const RECOVERY_MAIL_RESERVE_RATIO = 0.2;

/** Vigencia del token de reautenticación (PROPUESTA ajustable: 5 minutos, lo justo para completar la acción sensible). */
export const REAUTH_TTL_SECONDS = 300;

export type CodePurpose = 'login' | 'password_reset' | 'signup';

/** Tope diario de correos para un propósito: solo `password_reset` llega al total; los demás dejan libre la reserva. */
export const mailCeilingFor = (purpose: CodePurpose, dailyBudget: number): number =>
  purpose === 'password_reset' ? dailyBudget : Math.floor(dailyBudget * (1 - RECOVERY_MAIL_RESERVE_RATIO));

export interface CodeRecord {
  id: string;
  email: string;
  purpose: CodePurpose;
  codeHash: string;
  /** Solo en restablecer contraseña: hash del token del enlace. */
  resetTokenHash: string | null;
  /** Intentos ya gastados, contando el actual. */
  attempts: number;
  expiresAt: Date;
}
