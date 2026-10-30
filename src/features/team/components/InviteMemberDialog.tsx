import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertBanner, Button, Dialog, FormField, Input, Select, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { INVITABLE_ROLES, INVITE_ROLE_LABEL, type InvitableRole } from '../api/team.constants';

type InviteFormData = {
  email: string;
  role: InvitableRole;
};

interface InviteMemberDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onInvite: (data: InviteFormData) => void;
  isLoading?: boolean;
  /** Error del servidor con acción concreta (correo ya invitado, cupo del plan…). */
  errorMessage?: string | null;
}

const DEFAULT_VALUES: InviteFormData = { email: '', role: 'agent' };

export const InviteMemberDialog: React.FC<InviteMemberDialogProps> = ({
  isOpen,
  onClose,
  onInvite,
  isLoading,
  errorMessage,
}) => {
  const { t } = useTranslation();

  const schema = useMemo(
    () =>
      z.object({
        email: z.string().trim().email(t('teamDialogs.inviteEmailInvalid')),
        role: z.enum(INVITABLE_ROLES),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteFormData>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (isOpen) reset(DEFAULT_VALUES);
  }, [isOpen, reset]);

  const onSubmit = (data: InviteFormData) => {
    onInvite(data);
  };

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
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {errorMessage && (
          <AlertBanner variant="danger" title={t('errors.generic')} description={errorMessage} />
        )}

        <FormField label={t('teamDialogs.inviteEmail')} error={errors.email?.message} required>
          <Input
            {...register('email')}
            type="email"
            autoComplete="off"
            placeholder={t('teamDialogs.inviteEmailPlaceholder')}
          />
        </FormField>

        <FormField label={t('teamDialogs.inviteRole')} hint={t('teamDialogs.inviteRoleHint')}>
          <Select {...register('role')}>
            {INVITABLE_ROLES.map((role) => (
              <option key={role} value={role}>
                {t(INVITE_ROLE_LABEL[role])}
              </option>
            ))}
          </Select>
        </FormField>

        <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-4 border-t border-[var(--color-border)] sm:flex-row sm:items-center">
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            <Icon name="X" size={14} />
            <span>{t('teamDialogs.cancel')}</span>
          </Button>
          <Button type="submit" variant="primary" isLoading={isLoading} disabled={isLoading}>
            <Icon name="Send" size={14} />
            <span>{isLoading ? t('teamDialogs.inviteSending') : t('teamDialogs.inviteSend')}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
