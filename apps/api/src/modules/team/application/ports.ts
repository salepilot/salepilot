import type { Availability, InvitableRole, InvitationRecord, MemberRecord, MemberStatus, TeamRole } from '../domain/types.js';

export interface Clock {
  now(): Date;
}

export interface MemberPatch {
  role?: InvitableRole;
  status?: MemberStatus;
  availability?: Availability;
}

/** Integrantes de un negocio. Toda consulta lleva `tenantId`. */
export interface MemberStore {
  list(tenantId: string): Promise<MemberRecord[]>;
  find(tenantId: string, userId: string): Promise<MemberRecord | null>;
  findByEmail(tenantId: string, email: string): Promise<MemberRecord | null>;
  /** Integrantes que ocupan cupo: todos los que no están deshabilitados. */
  countActive(tenantId: string): Promise<number>;
  countActiveOwners(tenantId: string): Promise<number>;
  update(tenantId: string, userId: string, patch: MemberPatch): Promise<void>;
  remove(tenantId: string, userId: string): Promise<boolean>;
  /** Deshace un cambio o una baja cuando una carrera dejaría al negocio sin owner. */
  restore(tenantId: string, member: MemberRecord): Promise<void>;
  /** Crea la pertenencia; `exists` si la persona ya pertenece al negocio. */
  add(input: { tenantId: string; userId: string; role: TeamRole; now: Date }): Promise<'created' | 'exists'>;
  /** Cierra las sesiones de la persona en ese negocio (sus refresh tokens). */
  revokeSessions(tenantId: string, userId: string, now: Date): Promise<void>;
  tenantName(tenantId: string): Promise<string | null>;
  findUser(userId: string): Promise<{ email: string; fullName: string } | null>;
}

export interface InvitationStore {
  list(tenantId: string): Promise<InvitationRecord[]>;
  find(tenantId: string, id: string): Promise<InvitationRecord | null>;
  /** Invitaciones pendientes cuyo plazo no ha vencido: ocupan cupo. */
  countLivePending(tenantId: string, now: Date): Promise<number>;
  /** Pasa a revocadas las invitaciones pendientes ya vencidas de ese correo, para poder invitar de nuevo. */
  revokeExpiredFor(tenantId: string, email: string, now: Date): Promise<void>;
  /** `duplicate` si el correo ya tiene una invitación pendiente. */
  insert(record: InvitationRecord): Promise<'created' | 'duplicate'>;
  /** Pendiente a revocada, de forma atómica. `false` si ya no estaba pendiente. */
  revoke(tenantId: string, id: string): Promise<boolean>;
  /** Cambia el enlace y renueva la vigencia, solo si sigue pendiente. `null` si dejó de estarlo. */
  renew(
    tenantId: string,
    id: string,
    input: { tokenHash: string; expiresAt: Date; lastSentAt: Date },
  ): Promise<InvitationRecord | null>;
  /** Búsqueda global por el valor secreto del enlace (el token es la credencial, no el negocio). */
  findByTokenHash(tokenHash: string): Promise<InvitationRecord | null>;
  /**
   * Pendiente y vigente a aceptada, de forma atómica. Repetir con la misma persona da `true`:
   * así un reintento tras un fallo a medias no se rechaza.
   */
  claim(id: string, userId: string, now: Date): Promise<boolean>;
  /** Devuelve a pendiente una invitación que se reservó y no se pudo completar. */
  release(id: string, userId: string): Promise<void>;
  /**
   * Invitaciones cuyo último envío fue desde `since`. Sin `tenantId` cuenta las de todos los negocios (tope
   * global de correos). Una invitación se cuenta una vez aunque se reenvíe varias veces el mismo día.
   */
  countSentSince(tenantId: string | null, since: Date): Promise<number>;
}

/** Tope global de correos al día (códigos más invitaciones): lo comparte con el módulo de acceso `compose.ts`. */
export interface MailBudget {
  limit: number;
  /** Correos con código e invitaciones enviados desde `since`. */
  sentSince(since: Date): Promise<number>;
}

export interface TeamMailPort {
  sendTeamInvitation(input: {
    to: string;
    inviterName: string;
    businessName: string;
    role: InvitableRole;
    acceptUrl: string;
    expiresInDays: number;
  }): Promise<void>;
}

/** Cupo de integrantes del negocio: lo entrega el módulo de planes (entitlement `seats`) vía `compose.ts`. */
export interface SeatPolicy {
  limitFor(tenantId: string): Promise<number>;
}

export interface InviteTokens {
  create(): { token: string; tokenHash: string };
  hash(token: string): string;
}
