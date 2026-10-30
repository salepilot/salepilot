import { Dialog, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { InviteMemberForm, type InviteFormData } from './InviteMemberForm';

interface InviteMemberDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onInvite: (data: InviteFormData) => void;
  isLoading?: boolean;
  /** Error del servidor con acción concreta (correo ya invitado, cupo del plan…). */
  errorMessage?: string | null;
}

/** Editor rápido de invitación. El alta completa vive en `/team/invite`. */
export const InviteMemberDialog: React.FC<InviteMemberDialogProps> = ({
  isOpen,
  onClose,
  onInvite,
  isLoading,
  errorMessage,
}) => {
  const { t } = useTranslation();

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        <span className="flex items-center gap-2.5">
          <span className="p-2 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-xl shrink-0">
            <Icon name="UserPlus" size={20} />
          </span>
          <span>{t('teamDialogs.inviteTitle')}</span>
        </span>
      }
      description={t('teamDialogs.inviteSubtitle')}
    >
      <InviteMemberForm
        key={isOpen ? 'invite-open' : 'invite-closed'}
        onInvite={onInvite}
        onCancel={onClose}
        isLoading={isLoading}
        errorMessage={errorMessage}
      />
    </Dialog>
  );
};
