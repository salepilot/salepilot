import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, IconButton, Input } from '@salepilot/ui';
import type { CpMfaStatus } from '@/shared/api';
import { t } from '@/shared/i18n';
import { nowMs } from '@/shared/lib';
import { requestLogin } from '../api/authApi';
import { describeCredentialsFailure, type AccessFailure } from '../lib/accessErrors';
import { credentialsSchema, type CredentialsValues } from '../lib/accessSchemas';
import { useCountdown } from '../lib/useCountdown';
import { AccessAlert } from './AccessAlert';

export interface MfaChallenge {
  mfaToken: string;
  email: string;
  /** Marca de tiempo (ms) en que vence el reto del segundo factor. */
  expiresAt: number;
  /** `verify`: presentar un código. `enroll`: la cuenta no tiene TOTP y debe darlo de alta (ventana abierta). */
  mfaStatus: CpMfaStatus;
}

interface CredentialsStepProps {
  /** Correo recordado al volver del paso 2. La contraseña nunca se conserva. */
  initialEmail: string;
  onChallenge: (challenge: MfaChallenge) => void;
  onSubmitStart: () => void;
}

/** Paso 1: correo y contraseña. Errores genéricos, bloqueo con cuenta atrás ante un 429 y foco al primer error. */
export const CredentialsStep = ({ initialEmail, onChallenge, onSubmitStart }: CredentialsStepProps) => {
  const [showPassword, setShowPassword] = useState(false);
  const [failure, setFailure] = useState<AccessFailure | null>(null);
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);
  const waiting = useCountdown(blockedUntil);

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CredentialsValues>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: initialEmail, password: '' },
  });

  useEffect(() => {
    setFocus(initialEmail ? 'password' : 'email');
  }, [initialEmail, setFocus]);

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    onSubmitStart();
    try {
      const challenge = await requestLogin(values);
      onChallenge({
        mfaToken: challenge.mfaToken,
        email: values.email,
        expiresAt: nowMs() + challenge.expiresIn * 1000,
        mfaStatus: challenge.mfaStatus,
      });
    } catch (error) {
      const result = describeCredentialsFailure(error);
      setFailure(result);
      if (result.waitSeconds) setBlockedUntil(nowMs() + result.waitSeconds * 1000);
    }
  });

  const blocked = waiting > 0;
  // Con espera activa, el mensaje muestra la cuenta atrás real en vez del valor inicial.
  const message = blocked && failure ? t('access.errors.rateLimited', { seconds: waiting }) : failure?.message;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {message ? <AccessAlert message={message} requestId={failure?.requestId} /> : null}

      <FormField label={t('access.emailLabel')} error={errors.email?.message} required>
        <Input type="email" autoComplete="username" inputMode="email" placeholder={t('access.emailPlaceholder')} {...register('email')} />
      </FormField>

      <FormField label={t('access.passwordLabel')} error={errors.password?.message} required>
        <Input
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          endIcon={
            <IconButton
              aria-label={showPassword ? t('access.hidePassword') : t('access.showPassword')}
              aria-pressed={showPassword}
              size="sm"
              onClick={() => setShowPassword((value) => !value)}
              icon={<Icon name={showPassword ? 'EyeOff' : 'Eye'} />}
            />
          }
          {...register('password')}
        />
      </FormField>

      <Button type="submit" size="lg" fullWidth isLoading={isSubmitting} disabled={blocked}>
        <Icon name="ArrowRight" size="sm" />
        {isSubmitting ? t('access.continuing') : t('access.continue')}
      </Button>
    </form>
  );
};
