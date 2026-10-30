import React from 'react';
import { Button, Dialog, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TeamInvitationViewModel } from '../api/mappers';

interface RevokeInvitationDialogProps {
  isOpen: boolean;
  invitation: TeamInvitationViewModel;
  isRevoking?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Confirmación de una acción destructiva: retirar el enlace de invitación antes de que se use. */
export const RevokeInvitationDialog: React.FC<RevokeInvitationDialogProps> = ({
  isOpen,
  invitation,
  isRevoking = false,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      dismissible={false}
      title={
        <span className="flex items-center gap-3">
          <span className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-xl shrink-0">
            <Icon name="Trash" size={24} />
          </span>
          <span>{t('teamDialogs.revokeTitle')}</span>
        </span>
      }
      description={t('teamDialogs.revokeSubtitle')}
    >
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-text)]">
          {t('teamDialogs.revokeQuestion', { email: invitation.email })}
        </p>

        <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-4 border-t border-[var(--color-border)] sm:flex-row sm:items-center">
          <Button variant="outline" onClick={onClose} disabled={isRevoking} className="text-xs">
            <Icon name="X" size={14} />
            <span>{t('teamDialogs.cancel')}</span>
          </Button>
          <Button variant="danger" onClick={onConfirm} isLoading={isRevoking} disabled={isRevoking} className="text-xs">
            <Icon name="Trash" size={14} />
            <span>{isRevoking ? t('teamDialogs.revoking') : t('teamDialogs.revokeConfirm')}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
