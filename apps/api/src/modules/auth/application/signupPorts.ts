/** Sesión de alta: la emite la verificación del correo y se consume al completar el registro. */
export interface SignupSessionRecord {
  tokenHash: string;
  email: string;
  /** Ids asignados al crear la sesión: reintentar el alta no puede duplicar persona, negocio ni pertenencia. */
  userId: string;
  tenantId: string;
  membershipId: string;
  /** Identidad del proveedor validada (alta con Google); `null` en el alta por código de correo. */
  identity: { id: string; provider: 'google'; subject: string } | null;
  expiresAt: Date;
}

/** Invitación del equipo que el alta puede canjear. La forma la cumple el módulo `team`; `compose.ts` los une. */
export interface ResolvedInvitation {
  invitationId: string;
  tenantId: string;
  role: 'admin' | 'agent' | 'viewer';
  email: string;
}

export interface InvitationGateway {
  /** La invitación vigente del enlace, o la que esta misma persona ya aceptó (un reintento no debe fallar). */
  resolve(token: string, now: Date, userId: string): Promise<ResolvedInvitation | null>;
  /** Marca la invitación como aceptada por la persona. Idempotente. */
  markAccepted(invitationId: string, userId: string, now: Date): Promise<void>;
}

/** Prueba gratuita del negocio nuevo. La forma la cumple el módulo `plans`; `compose.ts` los une. */
export interface SubscriptionGateway {
  /** Inicia la prueba del negocio. Idempotente: repetir el alta no la reinicia. */
  startTrial(tenantId: string, now: Date): Promise<void>;
}

export interface AccountDraft {
  userId: string;
  /** Negocio nuevo (alta normal) o el de la invitación. */
  tenantId: string;
  membershipId: string;
  email: string;
  fullName: string;
  /** Nombre del negocio nuevo; `null` cuando se une a uno existente por invitación (no se crea negocio). */
  businessName: string | null;
  /** Rol de la pertenencia: `owner` en el alta normal, el invitado en el alta por invitación. */
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  passwordHash: string | null;
  /** Identidad que nace vinculada a la cuenta (alta con Google). */
  identity: { id: string; provider: 'google'; subject: string } | null;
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
