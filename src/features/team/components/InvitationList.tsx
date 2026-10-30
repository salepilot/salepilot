import React from 'react';
import { Button, Card, Badge, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import type { TeamInvitationViewModel } from '../api/mappers';
import { INVITATION_STATUS_LABEL, ROLE_LABEL, type InvitationStatus } from '../api/team.constants';

interface InvitationListProps {
  invitations: TeamInvitationViewModel[];
  /** Sin permiso de gestión no se muestran las acciones. */
  canManage: boolean;
  /** Invitación cuyo reenvío está en curso; evita dobles envíos. */
  resendingId?: string | null;
  /** Invitación cuya revocación está en curso. */
  revokingId?: string | null;
  onResend: (invitation: TeamInvitationViewModel) => void;
  onRevoke: (invitation: TeamInvitationViewModel) => void;
}

/** Primero lo que exige acción (pendiente y vencida); el historial cerrado queda al final. */
const STATUS_ORDER: Record<InvitationStatus, number> = { pending: 0, expired: 1, accepted: 2, revoked: 3 };

const byUrgency = (a: TeamInvitationViewModel, b: TeamInvitationViewModel): number =>
  STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.expiresAt.getTime() - b.expiresAt.getTime();

export const InvitationList: React.FC<InvitationListProps> = ({
  invitations,
  canManage,
  resendingId = null,
  revokingId = null,
  onResend,
  onRevoke,
}) => {
  const { t } = useTranslation();

  if (invitations.length === 0) {
    return (
      <section aria-labelledby="team-invitations-title" className="space-y-3">
        <h2 id="team-invitations-title" className="text-sm font-bold text-[var(--color-text)]">
          {t('team.invitations.title', { count: 0 })}
        </h2>
        <Card className="p-6 text-center border-dashed">
          <p className="text-sm text-[var(--color-text-muted)]">{t('team.invitations.empty')}</p>
        </Card>
      </section>
    );
  }

  return (
    <section aria-labelledby="team-invitations-title" className="space-y-3">
      <h2 id="team-invitations-title" className="text-sm font-bold text-[var(--color-text)]">
        {t('team.invitations.title', { count: invitations.length })}
      </h2>

      <ul className="grid grid-cols-1 gap-3">
        {[...invitations].sort(byUrgency).map((inv) => {
          const isClosed = inv.status === 'accepted' || inv.status === 'revoked';
          const isResending = resendingId === inv.id;
          const isRevoking = revokingId === inv.id;
          return (
            <li key={inv.id}>
              <Card className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] flex items-center justify-center shrink-0">
                    <Icon name="Mail" size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[var(--color-text)] text-sm break-all">{inv.email}</span>
                      <Badge variant="neutral" className="text-[11px]">
                        {t(ROLE_LABEL[inv.role])}
                      </Badge>
                      <Badge variant={inv.status === 'expired' ? 'danger' : 'info'} className="text-[11px]">
                        {t(INVITATION_STATUS_LABEL[inv.status])}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5 flex items-center gap-1 min-w-0">
                      <Icon name="Clock" size={11} className="shrink-0" />
                      <span className="min-w-0">{t('team.invitations.meta', { name: inv.invitedBy, date: formatDate(inv.expiresAt) })}</span>
                    </p>
                  </div>
                </div>

                {canManage && !isClosed && (
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onResend(inv)}
                      isLoading={isResending}
                      disabled={isResending || isRevoking}
                      aria-label={t('team.invitations.resendAria', { email: inv.email })}
                    >
                      <Icon name="RefreshCw" size={13} className="mr-1.5" /> {t('team.invitations.resend')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onRevoke(inv)}
                      disabled={isRevoking || isResending}
                      className="text-[var(--color-danger)]"
                      aria-label={t('team.invitations.revokeAria', { email: inv.email })}
                    >
                      <Icon name="Trash" size={13} className="mr-1.5" /> {t('team.invitations.revoke')}
                    </Button>
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
