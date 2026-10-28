import type { components } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';

export type MemberRole = components['schemas']['TeamMember']['role'];
/** Roles que se pueden asignar (el propietario no se asigna desde el panel). */
export type InvitableRole = components['schemas']['TeamInvitation']['role'];
export type MemberAvailability = components['schemas']['TeamMember']['availability'];
export type InvitationStatus = components['schemas']['TeamInvitation']['status'];

/** Mensaje técnico interno (no se muestra tal cual: la UI usa el catálogo i18n). */
export const EMPTY_TEAM_ERROR = 'Respuesta vacía del servidor (equipo)';

/** Claves de traducción de cada valor del contrato (no es texto visible). */
export const ROLE_LABEL: Record<MemberRole, TranslationKey> = {
  owner: 'teamDialogs.roleOwner',
  admin: 'teamDialogs.roleAdmin',
  agent: 'teamDialogs.roleAgent',
  viewer: 'teamDialogs.roleViewer',
};

export const INVITABLE_ROLES: readonly InvitableRole[] = ['admin', 'agent', 'viewer'];

export const INVITATION_STATUS_LABEL: Record<InvitationStatus, TranslationKey> = {
  pending: 'team.invitations.status.pending',
  accepted: 'team.invitations.status.accepted',
  expired: 'team.invitations.status.expired',
  revoked: 'team.invitations.status.revoked',
};
