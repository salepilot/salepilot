import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus } from 'lucide-react';
import { Button, Dialog, FormField, Input, Select, Icon } from '@/shared/ui';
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
}

const DEFAULT_VALUES: InviteFormData = { email: '', role: 'agent' };

export const InviteMemberDialog: React.FC<InviteMemberDialogProps> = ({
  isOpen,
  onClose,
  onInvite,
  isLoading,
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
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        <span className="flex items-center gap-2.5">
          <span className="p-2 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
            <Icon icon={UserPlus} size="md" aria-hidden="true" />
          </span>
          <span>{t('teamDialogs.inviteTitle')}</span>
        </span>
      }
      description={t('teamDialogs.inviteSubtitle')}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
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

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            {t('teamDialogs.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={isLoading}>
            {isLoading ? t('teamDialogs.inviteSending') : t('teamDialogs.inviteSend')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
