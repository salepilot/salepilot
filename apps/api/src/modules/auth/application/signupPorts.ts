/** Sesión de alta: la emite la verificación del correo y se consume al completar el registro. */
export interface SignupSessionRecord {
  tokenHash: string;
  email: string;
  /** Ids asignados al crear la sesión: reintentar el alta no puede duplicar persona, negocio ni pertenencia. */
  userId: string;
  tenantId: string;
  membershipId: string;
  expiresAt: Date;
}

export interface AccountDraft {
  userId: string;
  tenantId: string;
  membershipId: string;
  email: string;
  fullName: string;
  businessName: string;
  passwordHash: string | null;
  termsVersion: string;
  now: Date;
}

export interface SignupStore {
  createSession(record: SignupSessionRecord, now: Date): Promise<void>;
  /**
   * Reserva la sesión de forma atómica: solo si está vigente, sin consumir y sin otra petición en curso
   * (una reserva más vieja que `staleBefore` se considera abandonada). `null` si no se puede reservar.
   */
  claimSession(tokenHash: string, now: Date, staleBefore: Date): Promise<SignupSessionRecord | null>;
  /** Libera la reserva para poder reintentar tras un fallo. */
  releaseClaim(tokenHash: string): Promise<void>;
  /** Marca la sesión como consumida: no se puede usar otra vez. */
  completeSession(tokenHash: string, now: Date): Promise<void>;
  /**
   * Crea persona, negocio, pertenencia `owner` y la aceptación de términos. Idempotente por los ids del
   * borrador. `email_taken` si el correo ya pertenece a otra cuenta.
   */
  createAccount(draft: AccountDraft): Promise<'created' | 'email_taken'>;
}
