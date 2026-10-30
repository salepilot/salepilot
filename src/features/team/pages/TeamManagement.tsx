import { useEffect, useRef, useState } from 'react';
import { AlertBanner, Button, Skeleton, ErrorState, EmptyState, useToast, Icon } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { useOnlineStatus } from '@/shared/hooks';
import { can } from '@/shared/permissions';
import {
  useTeamMembers,
  useTeamInvitations,
  useInviteTeamMember,
  useUpdateMemberRole,
  useUpdateMemberAvailability,
  useRemoveMember,
  useResendInvitation,
  useRevokeInvitation,
} from '../api/useTeam';
import type { TeamInvitationViewModel } from '../api/mappers';
import type { InvitableRole, MemberAvailability } from '../api/team.constants';
import { MemberList, InvitationList, InviteMemberDialog, PermissionsMatrix, RevokeInvitationDialog } from '../components';

export const TeamManagement = () => {
  const { t } = useTranslation();
  const { user } = useRBAC();
  const { showSuccess, showError } = useToast();
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<TeamInvitationViewModel | null>(null);
  const isOnline = useOnlineStatus();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const membersQuery = useTeamMembers();
  const invitationsQuery = useTeamInvitations();
  const members = membersQuery.data ?? [];
  const invitations = invitationsQuery.data ?? [];

  const inviteMutation = useInviteTeamMember();
  const updateRoleMutation = useUpdateMemberRole();
  const updateAvailabilityMutation = useUpdateMemberAvailability();
  const removeMemberMutation = useRemoveMember();
  const resendInvitationMutation = useResendInvitation();
  const revokeInvitationMutation = useRevokeInvitation();

  const reportError = (error: unknown) => {
    showError(withRequestId(t('team.mutationError'), error, t('errors.requestId')));
  };

  useEffect(() => {
    if (!membersQuery.isLoading) h1Ref.current?.focus({ preventScroll: true });
  }, [membersQuery.isLoading]);

  const describeInviteError = (error: unknown): string => {
    if (error instanceof ApiError && error.code === 'already_invited') return t('teamDialogs.inviteAlreadyMember');
    if (error instanceof ApiError && error.code === 'plan_limit_reached') return t('teamDialogs.inviteSeatLimit');
    return withRequestId(t('teamDialogs.inviteError'), error, t('errors.requestId'));
  };

  const openInviteDialog = () => {
    setInviteError(null);
    setIsInviteOpen(true);
  };

  const closeInviteDialog = () => {
    setIsInviteOpen(false);
    setInviteError(null);
  };

  const handleInvite = (data: { email: string; role: InvitableRole }) => {
    setInviteError(null);
    inviteMutation.mutate(data, {
      onSuccess: () => {
        showSuccess(t('team.invitations.sent'));
        closeInviteDialog();
      },
      onError: (error) => setInviteError(describeInviteError(error)),
    });
  };

  const handleUpdateRole = (id: string, role: InvitableRole) => {
    const name = members.find((m) => m.id === id)?.name ?? '';
    updateRoleMutation.mutate(
      { id, role },
      { onSuccess: () => showSuccess(t('team.members.roleChanged', { name })), onError: reportError },
    );
  };

  const handleUpdateAvailability = (id: string, availability: MemberAvailability) => {
    updateAvailabilityMutation.mutate({ id, availability }, { onError: reportError });
  };

  const handleRemoveMember = (id: string) => {
    const name = members.find((m) => m.id === id)?.name ?? '';
    removeMemberMutation.mutate(id, {
      onSuccess: () => showSuccess(t('team.members.removed', { name })),
      onError: reportError,
    });
  };

  const handleResend = (invitation: TeamInvitationViewModel) => {
    resendInvitationMutation.mutate(invitation.id, {
      onSuccess: () => showSuccess(t('team.invitations.resent', { email: invitation.email })),
      onError: reportError,
    });
  };

  const handleRevoke = () => {
    if (!revokeTarget) return;
    const { id, email } = revokeTarget;
    revokeInvitationMutation.mutate(id, {
      onSuccess: () => showSuccess(t('team.invitations.revoked', { email })),
      onError: reportError,
      onSettled: () => setRevokeTarget(null),
    });
  };

  const canRead = user?.role ? can(user.role, 'team:read') : false;
  const canManageTeam = user?.role ? can(user.role, 'team:manage') : false;
  // El servidor sigue validando; sin conexión no se ofrecen escrituras que van a fallar.
  const canMutate = canManageTeam && isOnline;

  if (!canRead) {
    return (
      <div>
        <div role="alert" className="flex flex-col items-center justify-center text-center p-8 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)]">
          <div className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-full mb-3">
            <Icon name="ShieldAlert" size={28} />
          </div>
          <h1 className="text-lg font-bold text-[var(--color-text)]">{t('team.forbiddenTitle')}</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-md">{t('team.forbiddenDesc')}</p>
        </div>
      </div>
    );
  }

  if (membersQuery.isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-6">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-10 w-64 max-w-full rounded-xl" />
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (membersQuery.error) {
    return (
      <div className="space-y-4">
        <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">{t('team.title')}</h1>
        <ErrorState
          error={membersQuery.error}
          title={t('team.loadError')}
          message={t('team.loadErrorDesc')}
          onRetry={() => void membersQuery.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20">
      <InviteMemberDialog
        isOpen={isInviteOpen}
        onClose={closeInviteDialog}
        onInvite={handleInvite}
        isLoading={inviteMutation.isPending}
        errorMessage={inviteError}
      />

      {revokeTarget && (
        <RevokeInvitationDialog
          isOpen
          invitation={revokeTarget}
          isRevoking={revokeInvitationMutation.isPending}
          onClose={() => setRevokeTarget(null)}
          onConfirm={handleRevoke}
        />
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">{t('team.title')}</h1>
          </div>
          <p className="text-sm text-[var(--color-text-muted)]">{t('team.subtitle')}</p>
        </div>

        {canManageTeam && (
          <Button
            variant="primary"
            onClick={openInviteDialog}
            disabled={!isOnline}
            className="w-full sm:w-auto"
          >
            <Icon name="UserPlus" size={16} /> <span>{t('team.invite')}</span>
          </Button>
        )}
      </div>

      {!isOnline && (
        <AlertBanner variant="warning" title={t('team.offlineTitle')} description={t('team.offlineDesc')}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void membersQuery.refetch();
              void invitationsQuery.refetch();
            }}
          >
            <Icon name="RefreshCw" size={14} />
            <span>{t('common.retry')}</span>
          </Button>
        </AlertBanner>
      )}

      {invitationsQuery.error ? (
        <ErrorState
          error={invitationsQuery.error}
          message={t('team.invitations.loadError')}
          onRetry={() => void invitationsQuery.refetch()}
        />
      ) : (
        <InvitationList
          invitations={invitations}
          canManage={canMutate}
          resendingId={resendInvitationMutation.isPending ? (resendInvitationMutation.variables ?? null) : null}
          revokingId={revokeInvitationMutation.isPending ? (revokeInvitationMutation.variables ?? null) : null}
          onResend={handleResend}
          onRevoke={setRevokeTarget}
        />
      )}

      <section aria-labelledby="team-members-title" className="space-y-4">
        <h2 id="team-members-title" className="text-sm font-bold text-[var(--color-text)]">
          {t('team.activeMembers')}
        </h2>

        {members.length === 0 ? (
          <EmptyState
            title={t('team.emptyTitle')}
            description={t('team.emptyDesc')}
            {...(canMutate ? { actionLabel: t('team.invite'), onAction: openInviteDialog } : {})}
          />
        ) : (
          <MemberList
            members={members}
            currentUserId={user?.id}
            canManage={canMutate}
            pendingAvailabilityId={
              updateAvailabilityMutation.isPending ? updateAvailabilityMutation.variables?.id : undefined
            }
            onUpdateRole={handleUpdateRole}
            onRemove={handleRemoveMember}
            onUpdateAvailability={handleUpdateAvailability}
          />
        )}
      </section>

      <PermissionsMatrix />
    </div>
  );
};

