import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { authPath } from '@/shared/navigation';
import { Button, FormField, Icon, Input, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { AUTOCORRECT_OFF } from '../model/auth.constants';
import { createAccessEmailSchema, type AccessEmailValues } from '../model/validation';
import { GoogleAuthSection } from './GoogleAuthSection';
import { DevPreviewMethods } from './DevPreviewMethods';

interface AccessEmailStepProps {
  initialEmail: string;
  /** Hay otra acción en curso (Google): se bloquea el envío del correo. */
  isBusy?: boolean;
  onGoogleBusyChange?: (isBusy: boolean) => void;
  onSubmit: (values: AccessEmailValues) => void;
}

/** Paso 1 del acceso: Google o correo. No consulta al servidor, por lo que no revela si la cuenta existe. */
export const AccessEmailStep = ({ initialEmail, isBusy = false, onGoogleBusyChange, onSubmit }: AccessEmailStepProps) => {
  const { t } = useTranslation();
  const schema = useMemo(() => createAccessEmailSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AccessEmailValues>({ resolver: zodResolver(schema), defaultValues: { email: initialEmail } });

  return (
    <div className="space-y-4">
      <GoogleAuthSection intent="login" onBusyChange={onGoogleBusyChange} />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <p className="text-xs text-[var(--color-text-muted)]">{t('auth.access.emailSubtitle')}</p>
        <FormField label={t('auth.email')} error={errors.email?.message} required>
          <Input {...register('email')} type="email" autoComplete="username" autoCapitalize="none" autoCorrect={AUTOCORRECT_OFF} spellCheck={false} placeholder={t('auth.emailPlaceholder')} disabled={isBusy} />
        </FormField>
        <Button type="submit" variant="primary" fullWidth disabled={isBusy}>
          <span>{t('auth.access.continue')}</span>
          <Icon name="ArrowRight" size={16} />
        </Button>
      </form>
      <div className="text-center">
        <TextLink to={authPath.forgotPassword()} className="text-xs">
          {t('auth.forgotPassword')}
        </TextLink>
      </div>
      <DevPreviewMethods />
    </div>
  );
};
