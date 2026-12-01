export const TEAM_ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];
/** Roles que se pueden invitar o asignar desde la API: `owner` solo nace con el alta del negocio. */
export type InvitableRole = Exclude<TeamRole, 'owner'>;

export type MemberStatus = 'active' | 'disabled';
export type Availability = 'available' | 'busy' | 'offline';

/** Estado guardado de una invitación. `expired` no se guarda: se deduce de `expiresAt` (ver `invitationStatusAt`). */
export type InvitationStatus = 'pending' | 'accepted' | 'revoked';
export type InvitationViewStatus = InvitationStatus | 'expired';

/** Integrante de un negocio: pertenencia más los datos de la persona. El id es el de la persona. */
export interface MemberRecord {
  id: string;
  fullName: string;
  email: string;
  role: TeamRole;
  status: MemberStatus;
  availability: Availability;
  createdAt: Date;
}

export interface InvitationRecord {
  id: string;
  tenantId: string;
  /** Normalizado: minúsculas y sin espacios en los extremos. */
  email: string;
  role: InvitableRole;
  status: InvitationStatus;
  /** SHA-256 del valor opaco que viaja en el correo; el valor real nunca se guarda. */
  tokenHash: string;
  invitedByUserId: string;
  invitedByName: string;
  createdAt: Date;
  expiresAt: Date;
  lastSentAt: Date;
  /** Veces que se reenvió (las anteriores a este registro no lo llevan). */
  resends?: number;
  acceptedByUserId: string | null;
}

/** Quién hace la petición, ya verificado por el token: nunca sale del cuerpo. */
export interface Actor {
  userId: string;
  tenantId: string;
}
