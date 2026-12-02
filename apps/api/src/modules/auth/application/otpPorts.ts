import type { CodePurpose, CodeRecord } from '../domain/otpPolicy.js';

export interface MailPort {
  /** Acuse de recibo de un pedido de una tienda. El texto lo compone el servidor sin datos escritos por quien compra. */
  sendOrderReceipt(input: { to: string; subject: string; text: string }): Promise<void>;
  /** Aviso de una tienda a quien compra o reserva. El texto lo compone el servidor sin datos escritos por esa persona. */
  sendStoreNotice(input: { to: string; subject: string; text: string }): Promise<void>;
  /** Aviso de la plataforma a quien administra un negocio (renovación del plan). El texto lo compone el servidor. */
  sendPlatformNotice(input: { to: string; subject: string; text: string }): Promise<void>;
  sendLoginCode(input: { to: string; code: string; expiresInMinutes: number }): Promise<void>;
  sendSignupCode(input: { to: string; code: string; expiresInMinutes: number }): Promise<void>;
  sendPasswordReset(input: { to: string; code: string; resetUrl: string; expiresInMinutes: number }): Promise<void>;
  sendTeamInvitation(input: {
    to: string;
    inviterName: string;
    businessName: string;
    role: 'admin' | 'agent' | 'viewer';
    acceptUrl: string;
    expiresInDays: number;
  }): Promise<void>;
}

export interface CaptchaPort {
  verify(token: string, remoteIp?: string): Promise<boolean>;
}

export interface CodeCrypto {
  generateCode(): string;
  hashCode(email: string, purpose: CodePurpose, code: string): string;
  generateResetToken(): { token: string; tokenHash: string };
  hashResetToken(token: string): string;
  /** Comparación en tiempo constante. */
  equals(a: string, b: string): boolean;
  /** Token de reautenticación firmado, ligado a una persona y con vencimiento (ms desde 1970). */
  signReauth(userId: string, expiresAtMs: number): string;
  /** Id de la persona si la firma es válida y no venció; `null` en otro caso. */
  verifyReauth(token: string, nowMs: number): string | null;
}

export interface CodeStore {
  /** Solicitudes del correo desde la fecha dada (envíen o no), de la más antigua a la más reciente. */
  requestsSince(email: string, since: Date): Promise<Date[]>;
  /** Correos realmente enviados desde la fecha dada: alimenta el tope diario. */
  sentSince(since: Date): Promise<number>;
  recordRequest(input: { email: string; at: Date; sent: boolean }): Promise<void>;
  /** Invalida los códigos activos del correo y propósito, y guarda el nuevo. */
  issueCode(input: {
    id: string;
    email: string;
    purpose: CodePurpose;
    codeHash: string;
    resetTokenHash: string | null;
    expiresAt: Date;
    now: Date;
  }): Promise<void>;
  /**
   * Gasta un intento del código activo más reciente (vigente, sin consumir y con intentos disponibles).
   * Atómico: dos peticiones simultáneas no pueden exceder el máximo. `null` si no hay código utilizable.
   */
  spendAttempt(email: string, purpose: CodePurpose, now: Date, maxAttempts: number): Promise<CodeRecord | null>;
  findByResetToken(tokenHash: string, now: Date): Promise<CodeRecord | null>;
  /** Marca el código como usado; `false` si otra petición ya lo consumió. */
  consume(id: string, now: Date): Promise<boolean>;
  /** Invalida todos los códigos activos del correo y propósito. */
  invalidateAll(email: string, purpose: CodePurpose, now: Date): Promise<void>;
}
