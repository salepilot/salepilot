import { invitationStatusAt } from '../domain/rolePolicy.js';
import type { InvitableRole } from '../domain/types.js';
import type { InvitationStore, InviteTokens } from './ports.js';

export interface ResolvedInvitation {
  invitationId: string;
  tenantId: string;
  role: InvitableRole;
  email: string;
}

/**
 * Puerta que el módulo de acceso usa en el alta por invitación (`signup/complete` con `invitationToken`).
 * El módulo de acceso declara su propio puerto con esta misma forma; `compose.ts` los conecta.
 */
export interface InvitationGateway {
  /** La invitación vigente del enlace, o la que esta misma persona ya aceptó (un reintento no debe fallar). */
  resolve(token: string, now: Date, userId: string): Promise<ResolvedInvitation | null>;
  /** Marca la invitación como aceptada por la persona. Idempotente. */
  markAccepted(invitationId: string, userId: string, now: Date): Promise<void>;
}

export const createInvitationGateway = (deps: { invitations: InvitationStore; tokens: InviteTokens }): InvitationGateway => ({
  resolve: async (token, now, userId) => {
    const record = await deps.invitations.findByTokenHash(deps.tokens.hash(token));
    if (!record) {
      return null;
    }
    const usable =
      (record.status === 'pending' && invitationStatusAt(record, now) === 'pending') ||
      (record.status === 'accepted' && record.acceptedByUserId === userId);
    return usable
      ? { invitationId: record.id, tenantId: record.tenantId, role: record.role, email: record.email }
      : null;
  },

  markAccepted: async (invitationId, userId, now) => {
    await deps.invitations.claim(invitationId, userId, now);
  },
});
