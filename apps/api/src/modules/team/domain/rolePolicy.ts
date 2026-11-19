import type { InvitableRole, InvitationRecord, InvitationViewStatus, TeamRole } from './types.js';

const RANK: Readonly<Record<TeamRole, number>> = { viewer: 0, agent: 1, admin: 2, owner: 3 };

/** Solo owner y admin gestionan el equipo. */
export const canManageTeam = (role: TeamRole): boolean => role === 'owner' || role === 'admin';

/** Nadie invita ni asigna un rol mayor al propio. */
export const canAssignRole = (actor: TeamRole, role: InvitableRole): boolean => RANK[role] <= RANK[actor];

/**
 * Sobre quién puede actuar cada rol: owner sobre cualquiera; admin solo sobre agentes y visualizadores
 * (no sobre owners ni sobre otros admins).
 */
export const canManage = (actor: TeamRole, target: TeamRole): boolean =>
  actor === 'owner' || (actor === 'admin' && (target === 'agent' || target === 'viewer'));

/** Estado que ve la persona: una invitación pendiente cuyo plazo ya pasó se muestra como vencida. */
export const invitationStatusAt = (
  record: Pick<InvitationRecord, 'status' | 'expiresAt'>,
  now: Date,
): InvitationViewStatus => (record.status === 'pending' && record.expiresAt.getTime() <= now.getTime() ? 'expired' : record.status);
