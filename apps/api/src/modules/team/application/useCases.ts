import { newId } from '../../../shared/ids.js';
import {
  alreadyMember,
  forbidden,
  invitationNotPending,
  invitationPending,
  lastOwner,
  notFound,
  planLimitReached,
  rateLimited,
  selfModification,
  unauthenticated,
  validationFailed,
} from '../../../shared/errors.js';
import { canAssignRole, canManage, canManageTeam, invitationStatusAt } from '../domain/rolePolicy.js';
import type {
  Actor,
  Availability,
  InvitableRole,
  InvitationRecord,
  InvitationViewStatus,
  MemberRecord,
  MemberStatus,
  TeamRole,
} from '../domain/types.js';
import type {
  Clock,
  InvitationStore,
  InviteTokens,
  MailBudget,
  MemberPatch,
  MemberStore,
  SeatPolicy,
  TeamMailPort,
} from './ports.js';

const DAY_MS = 86_400_000;
const MAX_EMAIL_LENGTH = 254;

/** Espera sugerida cuando se agota un tope diario de correos de invitación. */
const MAIL_BUDGET_RETRY_SECONDS = 3600;

export interface TeamPolicy {
  invitationTtlDays: number;
  /** Tope diario de invitaciones (envíos y reenvíos) por negocio. */
  dailyInvitationLimit: number;
  /** Espera mínima entre dos envíos de la misma invitación. */
  resendCooldownSeconds: number;
}

export interface TeamDeps {
  members: MemberStore;
  invitations: InvitationStore;
  mail: TeamMailPort;
  seats: SeatPolicy;
  mailBudget: MailBudget;
  tokens: InviteTokens;
  clock: Clock;
  policy: TeamPolicy;
  /** Dirección del panel donde la persona acepta; el enlace del correo sale de aquí. */
  acceptBaseUrl: string;
  /** Envía sin hacer esperar la respuesta. */
  background: (task: Promise<void>) => void;
}

export interface MemberView {
  id: string;
  fullName: string;
  email: string;
  role: TeamRole;
  status: MemberStatus;
  availability: Availability;
  createdAt: string;
}

export interface InvitationView {
  id: string;
  email: string;
  role: InvitableRole;
  status: InvitationViewStatus;
  invitedByName: string;
  createdAt: string;
  expiresAt: string;
}

const toMemberView = (member: MemberRecord): MemberView => ({
  id: member.id,
  fullName: member.fullName,
  email: member.email,
  role: member.role,
  status: member.status,
  availability: member.availability,
  createdAt: member.createdAt.toISOString(),
});

const toInvitationView = (record: InvitationRecord, now: Date): InvitationView => ({
  id: record.id,
  email: record.email,
  role: record.role,
  status: invitationStatusAt(record, now),
  invitedByName: record.invitedByName,
  createdAt: record.createdAt.toISOString(),
  expiresAt: record.expiresAt.toISOString(),
});

/**
 * La persona que actúa se vuelve a leer de la base en cada operación: el rol y el estado del token pueden
 * estar desactualizados hasta 15 minutos (si la desactivaron o le bajaron el rol, deja de poder actuar ya).
 */
const requireMember = async (deps: TeamDeps, actor: Actor): Promise<MemberRecord> => {
  const member = await deps.members.find(actor.tenantId, actor.userId);
  if (!member || member.status === 'disabled') {
    throw unauthenticated();
  }
  return member;
};

const requireManager = async (deps: TeamDeps, actor: Actor): Promise<MemberRecord> => {
  const member = await requireMember(deps, actor);
  if (!canManageTeam(member.role)) {
    throw forbidden();
  }
  return member;
};

/** PROPUESTA (ajustable): cuentan los integrantes activos y las invitaciones pendientes vigentes. */
const requireSeat = async (deps: TeamDeps, tenantId: string, now: Date): Promise<void> => {
  const limit = await deps.seats.limitFor(tenantId);
  const used = (await deps.members.countActive(tenantId)) + (await deps.invitations.countLivePending(tenantId, now));
  if (used >= limit) {
    throw planLimitReached({ metric: 'seats', currentUsage: used, planLimit: limit });
  }
};

/**
 * Antes de enviar un correo de invitación: tope diario del negocio y tope global de correos (los códigos
 * también cuentan). Así un negocio no agota el envío de códigos de acceso de los demás.
 */
const requireMailRoom = async (deps: TeamDeps, tenantId: string, now: Date): Promise<void> => {
  const since = new Date(now.getTime() - DAY_MS);
  if ((await deps.invitations.countSentSince(tenantId, since)) >= deps.policy.dailyInvitationLimit) {
    throw rateLimited(MAIL_BUDGET_RETRY_SECONDS);
  }
  if ((await deps.mailBudget.sentSince(since)) >= deps.mailBudget.limit) {
    throw rateLimited(MAIL_BUDGET_RETRY_SECONDS);
  }
};

const sendInvitation = async (
  deps: TeamDeps,
  record: InvitationRecord,
  token: string,
  inviter: MemberRecord,
): Promise<void> => {
  const businessName = (await deps.members.tenantName(record.tenantId)) ?? '';
  deps.background(
    deps.mail.sendTeamInvitation({
      to: record.email,
      inviterName: inviter.fullName,
      businessName,
      role: record.role,
      acceptUrl: `${deps.acceptBaseUrl}/accept-invitation?token=${encodeURIComponent(token)}`,
      expiresInDays: deps.policy.invitationTtlDays,
    }),
  );
};

export const listMembers = async (deps: TeamDeps, actor: Actor): Promise<MemberView[]> => {
  await requireMember(deps, actor);
  return (await deps.members.list(actor.tenantId)).map(toMemberView);
};

export const listInvitations = async (deps: TeamDeps, actor: Actor): Promise<InvitationView[]> => {
  await requireManager(deps, actor);
  const now = deps.clock.now();
  return (await deps.invitations.list(actor.tenantId)).map((record) => toInvitationView(record, now));
};

export const createInvitation = async (
  deps: TeamDeps,
  actor: Actor,
  input: { email: string; role: InvitableRole },
): Promise<{ invitationId: string; email: string; role: InvitableRole; createdAt: string }> => {
  const manager = await requireManager(deps, actor);
  const email = input.email.trim().toLowerCase();
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH) {
    throw validationFailed([{ field: 'email', error: 'Escribe un correo válido.' }]);
  }
  if (!canAssignRole(manager.role, input.role)) {
    throw forbidden();
  }
  if (await deps.members.findByEmail(actor.tenantId, email)) {
    throw alreadyMember();
  }

  const now = deps.clock.now();
  await deps.invitations.revokeExpiredFor(actor.tenantId, email, now);
  await requireSeat(deps, actor.tenantId, now);
  await requireMailRoom(deps, actor.tenantId, now);

  const { token, tokenHash } = deps.tokens.create();
  const record: InvitationRecord = {
    id: newId('inv'),
    tenantId: actor.tenantId,
    email,
    role: input.role,
    status: 'pending',
    tokenHash,
    invitedByUserId: manager.id,
    invitedByName: manager.fullName,
    createdAt: now,
    expiresAt: new Date(now.getTime() + deps.policy.invitationTtlDays * DAY_MS),
    lastSentAt: now,
    acceptedByUserId: null,
  };
  if ((await deps.invitations.insert(record)) === 'duplicate') {
    throw invitationPending();
  }
  await sendInvitation(deps, record, token, manager);
  return { invitationId: record.id, email: record.email, role: record.role, createdAt: record.createdAt.toISOString() };
};

export const revokeInvitation = async (deps: TeamDeps, actor: Actor, id: string): Promise<void> => {
  await requireManager(deps, actor);
  const record = await deps.invitations.find(actor.tenantId, id);
  if (!record) {
    throw notFound();
  }
  if (record.status !== 'pending' || !(await deps.invitations.revoke(actor.tenantId, id))) {
    throw invitationNotPending();
  }
};

/** PROPUESTA (ajustable): reenvíos de una misma invitación; cada uno es un correo que sale del cupo diario. */
const MAX_INVITATION_RESENDS = 5;

/** Reenvía con un enlace nuevo (el anterior deja de servir) y renueva la vigencia. Admite invitaciones vencidas. */
export const resendInvitation = async (deps: TeamDeps, actor: Actor, id: string): Promise<InvitationView> => {
  const manager = await requireManager(deps, actor);
  const record = await deps.invitations.find(actor.tenantId, id);
  if (!record) {
    throw notFound();
  }
  if (record.status !== 'pending') {
    throw invitationNotPending();
  }

  if ((record.resends ?? 0) >= MAX_INVITATION_RESENDS) {
    throw rateLimited(deps.policy.invitationTtlDays * 86_400);
  }
  const now = deps.clock.now();
  const waitedSeconds = (now.getTime() - record.lastSentAt.getTime()) / 1000;
  if (waitedSeconds < deps.policy.resendCooldownSeconds) {
    throw rateLimited(deps.policy.resendCooldownSeconds - waitedSeconds);
  }
  // Una vencida no ocupaba cupo: renovarla lo vuelve a ocupar.
  if (invitationStatusAt(record, now) === 'expired') {
    await requireSeat(deps, actor.tenantId, now);
  }
  await requireMailRoom(deps, actor.tenantId, now);

  const { token, tokenHash } = deps.tokens.create();
  const renewed = await deps.invitations.renew(actor.tenantId, id, {
    tokenHash,
    expiresAt: new Date(now.getTime() + deps.policy.invitationTtlDays * DAY_MS),
    lastSentAt: now,
  });
  if (!renewed) {
    throw invitationNotPending();
  }
  await sendInvitation(deps, renewed, token, manager);
  return toInvitationView(renewed, now);
};

/**
 * Acepta una invitación con la sesión de una persona que ya tiene cuenta. Todo caso inválido (desconocida,
 * vencida, revocada, usada o de otro correo) responde igual: 404, sin revelar cuál fue.
 */
export const acceptInvitation = async (
  deps: TeamDeps,
  actor: Actor,
  invitationToken: string,
): Promise<{ tenantId: string; role: InvitableRole }> => {
  const user = await deps.members.findUser(actor.userId);
  if (!user) {
    throw unauthenticated();
  }
  const now = deps.clock.now();
  const record = await deps.invitations.findByTokenHash(deps.tokens.hash(invitationToken));
  if (
    !record ||
    record.status !== 'pending' ||
    invitationStatusAt(record, now) !== 'pending' ||
    record.email !== user.email.trim().toLowerCase()
  ) {
    throw notFound();
  }
  if (await deps.members.find(record.tenantId, actor.userId)) {
    throw alreadyMember();
  }
  if (!(await deps.invitations.claim(record.id, actor.userId, now))) {
    throw notFound();
  }
  try {
    const added = await deps.members.add({ tenantId: record.tenantId, userId: actor.userId, role: record.role, now });
    if (added === 'exists') {
      throw alreadyMember();
    }
  } catch (error) {
    // La invitación se reservó y no se pudo completar: se libera para que la persona pueda reintentar.
    await deps.invitations.release(record.id, actor.userId);
    throw error;
  }
  return { tenantId: record.tenantId, role: record.role };
};

/** Comprobaciones comunes de editar o quitar a otra persona. Devuelve a quien actúa y al objetivo. */
const requireTarget = async (
  deps: TeamDeps,
  actor: Actor,
  targetId: string,
  touchesAccess: boolean,
): Promise<{ manager: MemberRecord; target: MemberRecord }> => {
  const manager = await requireManager(deps, actor);
  const target = await deps.members.find(actor.tenantId, targetId);
  if (!target) {
    throw notFound();
  }
  const isSelf = target.id === manager.id;
  if (isSelf && touchesAccess) {
    throw selfModification();
  }
  // Cambiar la propia disponibilidad no es gestionar a otra persona: la puede hacer cualquier owner o admin.
  if (!isSelf && !canManage(manager.role, target.role)) {
    throw forbidden();
  }
  return { manager, target };
};

/** Un owner activo deja de serlo si se le baja el rol, se deshabilita o se elimina; uno ya deshabilitado no cuenta. */
const isActiveOwner = (member: MemberRecord): boolean => member.role === 'owner' && member.status === 'active';

/** Quitar o degradar al owner activo exige que quede otro. La comprobación previa es barata; la posterior cubre carreras. */
const ensureAnotherOwner = async (deps: TeamDeps, tenantId: string): Promise<void> => {
  if ((await deps.members.countActiveOwners(tenantId)) <= 1) {
    throw lastOwner();
  }
};

export const updateMember = async (
  deps: TeamDeps,
  actor: Actor,
  targetId: string,
  patch: MemberPatch,
): Promise<MemberView> => {
  if (patch.role === undefined && patch.status === undefined && patch.availability === undefined) {
    throw validationFailed([{ field: 'body', error: 'Envía al menos un campo para actualizar.' }]);
  }
  const touchesAccess = patch.role !== undefined || patch.status !== undefined;
  const { manager, target } = await requireTarget(deps, actor, targetId, touchesAccess);

  if (patch.role !== undefined && !canAssignRole(manager.role, patch.role)) {
    throw forbidden();
  }
  const losesOwnership = isActiveOwner(target) && (patch.role !== undefined || patch.status === 'disabled');
  if (losesOwnership) {
    await ensureAnotherOwner(deps, actor.tenantId);
  }
  const now = deps.clock.now();
  if (patch.status === 'active' && target.status === 'disabled') {
    await requireSeat(deps, actor.tenantId, now);
  }

  await deps.members.update(actor.tenantId, target.id, patch);
  if (losesOwnership && (await deps.members.countActiveOwners(actor.tenantId)) === 0) {
    await deps.members.restore(actor.tenantId, target);
    throw lastOwner();
  }
  if (patch.status === 'disabled') {
    await deps.members.revokeSessions(actor.tenantId, target.id, now);
  }

  const updated = await deps.members.find(actor.tenantId, target.id);
  if (!updated) {
    throw notFound();
  }
  return toMemberView(updated);
};

export const deleteMember = async (deps: TeamDeps, actor: Actor, targetId: string): Promise<void> => {
  const { target } = await requireTarget(deps, actor, targetId, true);
  const losesOwnership = isActiveOwner(target);
  if (losesOwnership) {
    await ensureAnotherOwner(deps, actor.tenantId);
  }
  if (!(await deps.members.remove(actor.tenantId, target.id))) {
    throw notFound();
  }
  if (losesOwnership && (await deps.members.countActiveOwners(actor.tenantId)) === 0) {
    await deps.members.restore(actor.tenantId, target);
    throw lastOwner();
  }
  await deps.members.revokeSessions(actor.tenantId, target.id, deps.clock.now());
};
