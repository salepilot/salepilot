import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertBanner, Button, LinkButton, Skeleton, ErrorState, EmptyState, useToast, Icon, PageHeader } from '@/shared/ui';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useRBAC } from '@/shared/entitlements';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { useOnlineStatus } from '@/shared/hooks';
import { can } from '@/shared/permissions';
import {
  useTeamMembers,
  useTeamInvitations,
  useUpdateMemberRole,
  useUpdateMemberAvailability,
  useRemoveMember,
  useResendInvitation,
  useRevokeInvitation,
} from '../api/useTeam';
import type { TeamInvitationViewModel } from '../api/mappers';
import type { InvitableRole, MemberAvailability } from '../api/team.constants';
import { MemberList, InvitationList, PermissionsMatrix, RevokeInvitationDialog } from '../components';
import { teamInvitePath } from './team.paths';

export const TeamManagement = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useRBAC();
  const { showSuccess, showError } = useToast();
  const [revokeTarget, setRevokeTarget] = useState<TeamInvitationViewModel | null>(null);
  const isOnline = useOnlineStatus();

  const membersQuery = useTeamMembers();
  const invitationsQuery = useTeamInvitations();
  const members = membersQuery.data ?? [];
  const invitations = invitationsQuery.data ?? [];

  const updateRoleMutation = useUpdateMemberRole();
  const updateAvailabilityMutation = useUpdateMemberAvailability();
  const removeMemberMutation = useRemoveMember();
  const resendInvitationMutation = useResendInvitation();
  const revokeInvitationMutation = useRevokeInvitation();

  const reportError = (error: unknown) => {
    showError(withRequestId(t('team.mutationError'), error, t('errors.requestId')));
  };

  // Rechazan si el servidor falla: MemberList mantiene el diálogo abierto y muestra el error dentro.
  const handleUpdateRole = async (id: string, role: InvitableRole) => {
    const name = members.find((m) => m.id === id)?.name ?? '';
    await updateRoleMutation.mutateAsync({ id, role });
    showSuccess(t('team.members.roleChanged', { name }));
  };

  const handleUpdateAvailability = (id: string, availability: MemberAvailability) => {
    updateAvailabilityMutation.mutate({ id, availability }, { onError: reportError });
  };

  const handleRemoveMember = async (id: string) => {
    const name = members.find((m) => m.id === id)?.name ?? '';
    await removeMemberMutation.mutateAsync(id);
    showSuccess(t('team.members.removed', { name }));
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
      <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-4`}>
        <PageHeader title={t('team.title')} description={t('team.subtitle')} />
        <ErrorState title={t('team.forbiddenTitle')} message={t('team.forbiddenDesc')} />
      </div>
    );
  }

  if (membersQuery.isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.wide} space-y-6`}>
        <span className="sr-only">{t('common.loading')}</span>
        <PageHeader title={t('team.title')} description={t('team.subtitle')} />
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
      <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-4`}>
        <PageHeader title={t('team.title')} description={t('team.subtitle')} />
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
    <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-8 pb-20`}>
      {revokeTarget && (
        <RevokeInvitationDialog
          isOpen
          invitation={revokeTarget}
          isRevoking={revokeInvitationMutation.isPending}
          onClose={() => setRevokeTarget(null)}
          onConfirm={handleRevoke}
        />
      )}

      <PageHeader
        title={t('team.title')}
        description={t('team.subtitle')}
        actions={
          canManageTeam && (
            <LinkButton to={teamInvitePath()} variant="primary" size="md" className="w-full sm:w-auto text-sm">
              <Icon name="UserPlus" size={16} /> <span>{t('team.invite')}</span>
            </LinkButton>
          )
        }
      />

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
            {...(canMutate ? { actionLabel: t('team.invite'), onAction: () => navigate(teamInvitePath()) } : {})}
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

