import type { TotpWindow } from '../../../shared/crypto/totp.js';

/** Segundo factor de una persona. Es global (como las passkeys): no lleva `tenantId`. */
export interface MfaRecord {
  userId: string;
  /** Secreto TOTP cifrado; `null` mientras no esté activada. */
  secretEnc: string | null;
  enabledAt: Date | null;
  /** Último paso TOTP aceptado: un código no sirve dos veces. */
  lastStep: number | null;
  /** Resúmenes de los códigos de recuperación sin usar. */
  recoveryHashes: string[];
  pending: { secretEnc: string; expiresAt: Date } | null;
}

export type MfaEventType = 'enabled' | 'disabled' | 'recovery_code_used' | 'recovery_codes_regenerated' | 'support_reset' | 'verification_failures';

/** Solo en acciones de soporte. */
export interface MfaEventDetail {
  operator: string;
  reason: string;
}

export interface MfaStore {
  find(userId: string): Promise<MfaRecord | null>;
  /** Guarda el secreto pendiente. `false` si ya está activada. */
  savePending(userId: string, pending: { secretEnc: string; expiresAt: Date }): Promise<boolean>;
  /** Activa si el pendiente sigue siendo el que se verificó; `false` si otra petición se adelantó. */
  activate(userId: string, input: { secretEnc: string; step: number; recoveryHashes: string[]; now: Date }): Promise<boolean>;
  /** Marca el paso como usado; `false` si ese paso (o uno posterior) ya se aceptó. */
  consumeTotpStep(userId: string, step: number): Promise<boolean>;
  /** Gasta un código de recuperación; `false` si no existe o ya se usó. */
  consumeRecoveryCode(userId: string, hash: string): Promise<boolean>;
  replaceRecoveryCodes(userId: string, hashes: string[]): Promise<boolean>;
  /** Guarda el mismo secreto cifrado con la llave vigente, si nadie lo cambió entretanto. */
  reencryptSecret(userId: string, previous: string, next: string): Promise<void>;
  remove(userId: string): Promise<void>;
  recordEvent(userId: string, type: MfaEventType, at: Date, detail?: MfaEventDetail): Promise<void>;
}

export interface MfaChallengeStore {
  create(record: { tokenHash: string; userId: string; expiresAt: Date }): Promise<void>;
  /** Gasta un intento de forma atómica; `null` si no existe, venció o ya no le quedan intentos. */
  registerAttempt(tokenHash: string, now: Date, maxAttempts: number): Promise<{ userId: string } | null>;
  /** Borra el reto; `false` si otra petición ya lo había gastado. */
  consume(tokenHash: string): Promise<boolean>;
  /** Anula los accesos a medias de la persona (cambió o restableció su contraseña). */
  removeByUser(userId: string): Promise<void>;
}

export interface MfaCrypto {
  generateSecret(): string;
  verifyTotp(secret: string, code: string, now: Date, window: TotpWindow): number | null;
  otpauthUri(issuer: string, account: string, secret: string): string;
  /** Imagen SVG del código QR como dirección `data:`. El secreto nunca sale a un servicio externo. */
  qrDataUri(text: string): string;
  generateRecoveryCodes(count: number): string[];
  /** Resumen con secreto del servidor; ignora mayúsculas, espacios y guiones. */
  hashRecoveryCode(userId: string, code: string): string;
}
