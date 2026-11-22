import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, FormAlert, FormField, Icon, Input, Select } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { INVITABLE_ROLES, INVITE_ROLE_LABEL, type InvitableRole } from '../api/team.constants';

export interface InviteFormData {
  email: string;
  role: InvitableRole;
}

interface InviteMemberFormProps {
  onInvite: (data: InviteFormData) => void;
  onCancel: () => void;
  isLoading?: boolean | undefined;
  /** Sin conexión no se ofrece la escritura. */
  disabled?: boolean | undefined;
  /** Error del servidor con acción concreta (correo ya invitado, cupo del plan…). */
  errorMessage?: string | null | undefined;
  /** Avisa si el formulario tiene cambios sin enviar (para `UnsavedChangesGuard`). */
  onDirtyChange?: ((isDirty: boolean) => void) | undefined;
}

const DEFAULT_VALUES: InviteFormData = { email: '', role: 'agent' };

/** Formulario compartido por el alta de equipo en página y el editor rápido. */
export const InviteMemberForm = ({ onInvite, onCancel, isLoading, disabled = false, errorMessage, onDirtyChange }: InviteMemberFormProps) => {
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
    formState: { errors, isDirty },
  } = useForm<InviteFormData>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  return (
    <form onSubmit={handleSubmit((data) => onInvite(data))} noValidate className="space-y-4">
      {errorMessage && <FormAlert message={errorMessage} />}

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

      <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-4 sm:flex-row sm:items-center">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
          <Icon name="X" size={14} />
          <span>{t('teamDialogs.cancel')}</span>
        </Button>
        <Button type="submit" variant="primary" isLoading={isLoading} disabled={isLoading || disabled}>
          <Icon name="Send" size={14} />
          <span>{isLoading ? t('teamDialogs.inviteSending') : t('teamDialogs.inviteSend')}</span>
        </Button>
      </div>
    </form>
  );
};
