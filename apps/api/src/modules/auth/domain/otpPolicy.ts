/** Reglas de los códigos por correo (acceso y restablecer contraseña), tal como las declara `api/openapi.yaml`. */
export const OTP_POLICY = {
  codeLength: 6,
  ttlMinutes: 10,
  maxAttempts: 5,
  resendCooldownSeconds: 30,
  maxRequestsPerHour: 5,
} as const;

export type CodePurpose = 'login' | 'password_reset' | 'signup';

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
