import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { authPath, marketingOrigin } from '@/shared/navigation';
import { Button, FormField, Icon, Input, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { AUTOCORRECT_OFF } from '../model/auth.constants';
import { createAccessEmailSchema, type AccessEmailValues } from '../model/validation';
import { GoogleAuthSection } from './GoogleAuthSection';
import { PasskeyLoginButton } from './PasskeyLoginButton';

interface AccessEmailStepProps {
  initialEmail: string;
  /** Hay otra acción en curso (Google o passkey): se bloquea el envío del correo. */
  isBusy?: boolean;
  onAlternativeBusyChange?: (isBusy: boolean) => void;
  onSubmit: (values: AccessEmailValues) => void;
}

/** Paso 1 del acceso: Google, passkey o correo. No consulta al servidor, por lo que no revela si la cuenta existe. */
export const AccessEmailStep = ({ initialEmail, isBusy = false, onAlternativeBusyChange, onSubmit }: AccessEmailStepProps) => {
  const { t } = useTranslation();
  const legalBase = marketingOrigin();
  const schema = useMemo(() => createAccessEmailSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AccessEmailValues>({ resolver: zodResolver(schema), defaultValues: { email: initialEmail } });

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField label={t('auth.email')} hint={t('auth.access.emailSubtitle')} error={errors.email?.message} required>
          <Input {...register('email')} type="email" autoComplete="username webauthn" aria-required="true" autoCapitalize="none" autoCorrect={AUTOCORRECT_OFF} spellCheck={false} placeholder={t('auth.emailPlaceholder')} disabled={isBusy} />
        </FormField>
        <Button type="submit" variant="primary" fullWidth disabled={isBusy}>
          <span>{t('auth.access.continue')}</span>
          <Icon name="ArrowRight" size={16} />
        </Button>
      </form>
      <GoogleAuthSection intent="login" layout="provider-alternative" disabled={isBusy} onBusyChange={onAlternativeBusyChange} />
      <PasskeyLoginButton disabled={isBusy} onBusyChange={onAlternativeBusyChange} />
      <p className="text-center text-xs text-[var(--color-text-muted)]">
        {t('auth.access.legalNotice')}{' '}
        <TextLink href={`${legalBase}${authPath.terms()}`} external underline="always">
          {t('auth.access.legalTerms')}
        </TextLink>{' '}
        {t('auth.access.legalAnd')}{' '}
        <TextLink href={`${legalBase}${authPath.privacy()}`} external underline="always">
          {t('auth.access.legalPrivacy')}
        </TextLink>
      </p>
    </div>
  );
};
