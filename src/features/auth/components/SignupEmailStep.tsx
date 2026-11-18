import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Input, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { AUTOCORRECT_OFF } from '../model/auth.constants';
import { GoogleAuthSection } from './GoogleAuthSection';
import { createSignupEmailSchema, type SignupEmailValues } from '../model/signupValidation';

interface SignupEmailStepProps {
  initialEmail?: string;
  isSubmitting: boolean;
  /** Hay otra acción en curso (Google): se bloquea el envío del correo. */
  isBusy?: boolean;
  onGoogleBusyChange?: (isBusy: boolean) => void;
  onSubmit: (values: SignupEmailValues) => void | Promise<void>;
}

export const SignupEmailStep = ({ initialEmail = '', isSubmitting, isBusy = false, onGoogleBusyChange, onSubmit }: SignupEmailStepProps) => {
  const { t } = useTranslation();
  const schema = useMemo(() => createSignupEmailSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupEmailValues>({ resolver: zodResolver(schema), defaultValues: { email: initialEmail } });

  const isFormBusy = isSubmitting || isBusy;

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <p className="text-sm text-[var(--color-text-muted)]">{t('auth.signup.emailSubtitle')}</p>
        <FormField label={t('auth.email')} error={errors.email?.message} required>
          <Input {...register('email')} type="email" autoComplete="username" autoCapitalize="none" autoCorrect={AUTOCORRECT_OFF} spellCheck={false} placeholder={t('auth.emailExamplePlaceholder')} disabled={isBusy} />
        </FormField>
        <Button variant="primary" fullWidth isLoading={isSubmitting} disabled={isBusy} type="submit"><Icon name="Mail" size="sm" />
          {t('auth.signup.sendCode')}
        </Button>
      </form>
      <GoogleAuthSection intent="signup" layout="provider-alternative" disabled={isFormBusy} onBusyChange={onGoogleBusyChange} />
    </div>
  );
};
