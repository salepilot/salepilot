import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackButton, Card, Icon, useToast } from '@/shared/ui';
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
  const headingRef = useRef<HTMLHeadingElement>(null);

  const canManageTeam = user?.role ? can(user.role, 'team:manage') : false;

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
      navigate(TEAM_PATH, { replace: true });
    } catch (error) {
      setInviteError(describeInviteError(error));
    }
  };

  if (!canManageTeam) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-4`}>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
          {t('team.forbiddenTitle')}
        </h1>
        <p role="alert" className="rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-4 text-sm text-[var(--color-warning-text)]">
          {t('team.forbiddenDesc')}
        </p>
        <BackButton fallback={TEAM_PATH} label={t('team.inviteBack')} />
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <div className="flex items-start gap-3">
        <BackButton fallback={TEAM_PATH} label={t('team.inviteBack')} />
        <div className="min-w-0">
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none flex items-center gap-2">
            <Icon name="UserPlus" size={24} className="text-[var(--color-primary)]" />
            <span>{t('teamDialogs.inviteTitle')}</span>
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('teamDialogs.inviteSubtitle')}</p>
        </div>
      </div>

      {!isOnline && (
        <p role="status" className="rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          {t('team.offlineDesc')}
        </p>
      )}

      <Card className="p-5">
        <InviteMemberForm
          onInvite={(data) => void handleInvite(data)}
          onCancel={() => navigate(TEAM_PATH)}
          isLoading={inviteMutation.isPending}
          disabled={!isOnline}
          errorMessage={inviteError}
        />
      </Card>
    </div>
  );
};
