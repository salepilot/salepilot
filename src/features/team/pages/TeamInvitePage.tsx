import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertBanner, DetailHeader, Card, ErrorState, UnsavedChangesGuard, useToast } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { ApiError, withRequestId } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { can } from '@/shared/permissions';
import { useInviteTeamMember } from '../api/useTeam';
import { InviteMemberForm, type InviteFormData } from '../components/InviteMemberForm';
import { TEAM_PATH } from './team.paths';

/** Alta de una persona del equipo como página propia (Page-level Master-Detail). */
export const TeamInvitePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useRBAC();
  const { showSuccess } = useToast();
  const isOnline = useOnlineStatus();
  const inviteMutation = useInviteTeamMember();
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const canManageTeam = user?.role ? can(user.role, 'team:manage') : false;

  // Se sale a la lista solo tras renderizar sin cambios pendientes: así la guarda no frena una invitación ya enviada.
  useEffect(() => {
    if (isSent) navigate(TEAM_PATH, { replace: true });
  }, [isSent, navigate]);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    document.title = t('team.inviteDocumentTitle', { app: t('common.appName') });
  }, [t]);

  const describeInviteError = (error: unknown): string => {
    if (error instanceof ApiError && error.code === 'already_invited') return t('teamDialogs.inviteAlreadyMember');
    if (error instanceof ApiError && error.code === 'plan_limit_reached') return t('teamDialogs.inviteSeatLimit');
    return withRequestId(t('teamDialogs.inviteError'), error, t('errors.requestId'));
  };

  const handleInvite = async (data: InviteFormData) => {
    setInviteError(null);
    try {
      await inviteMutation.mutateAsync(data);
      showSuccess(t('team.invitations.sent'));
      setIsSent(true);
    } catch (error) {
      setInviteError(describeInviteError(error));
    }
  };

  if (!canManageTeam) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-4`}>
        <DetailHeader
          headingRef={headingRef}
          title={t('teamDialogs.inviteTitle')}
          backFallback={TEAM_PATH}
          backLabel={t('team.inviteBack')}
        />
        <ErrorState title={t('team.forbiddenTitle')} message={t('team.forbiddenDesc')} />
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={headingRef}
        title={t('teamDialogs.inviteTitle')}
        backFallback={TEAM_PATH}
        backLabel={t('team.inviteBack')}
        subtitle={t('teamDialogs.inviteSubtitle')}
      />

      {!isOnline && (
        <AlertBanner variant="warning" title={t('team.offlineTitle')} description={t('team.offlineDesc')} />
      )}

      <UnsavedChangesGuard isDirty={isDirty && !isSent} onDiscard={() => navigate(TEAM_PATH)} showBanner={false} />

      <Card className="p-5">
        <InviteMemberForm
          onInvite={(data) => void handleInvite(data)}
          onCancel={() => navigate(TEAM_PATH)}
          isLoading={inviteMutation.isPending}
          disabled={!isOnline}
          errorMessage={inviteError}
          onDirtyChange={setIsDirty}
        />
      </Card>
    </div>
  );
};
