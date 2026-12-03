import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Card, FormField, Icon, Input, useToast } from '@/shared/ui';
import { ApiError } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { MethodIcon } from './MethodIcon';
import { executeInvisibleCaptcha } from '@/shared/captcha';
import { useForgotPasswordMutation, useSetPasswordMutation } from '../api/useAuthApi';
import { describeAccessError } from '../model/accessErrors';
import { SET_PASSWORD_ACTION } from '../model/auth.constants';
import { createChangePasswordSchema, type ChangePasswordValues, type ResetPasswordFormValues } from '../model/validation';
import { EmailCodeStep } from './EmailCodeStep';
import { ResetPasswordForm } from './ResetPasswordForm';

const ERROR_ID = 'password-method-error';
const CODE_INVALID = 'AUTH_CODE_INVALID';
const HTTP_UNAUTHORIZED = 401;

interface PasswordMethodCardProps {
  hasPassword: boolean;
  /** Correo de la sesión: a él llega el código si todavía no hay contraseña. */
  email: string;
}

/** Sin contraseña: código al correo de la sesión → contraseña nueva. Con contraseña: contraseña actual → nueva. */
type SetFlow = { step: 'idle' } | { step: 'code' } | { step: 'password'; code: string };

export const PasswordMethodCard = ({ hasPassword, email }: PasswordMethodCardProps) => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [flow, setFlow] = useState<SetFlow>({ step: 'idle' });
  const isOnline = useOnlineStatus();
  // Divulgación progresiva: el formulario de tres campos solo aparece cuando la persona quiere cambiarla.
  const [isChanging, setIsChanging] = useState(false);
  const [cooldown, setCooldown] = useState<number | undefined>(undefined);
  const setPassword = useSetPasswordMutation();
  const sendCode = useForgotPasswordMutation();

  const schema = useMemo(() => createChangePasswordSchema(t), [t]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({ resolver: zodResolver(schema) });

  const fail = (err: unknown) => {
    const view = describeAccessError(err, t, 'auth.methods.saveError');
    setError(err instanceof ApiError && err.status === HTTP_UNAUTHORIZED ? t('auth.methods.password.wrongCurrent') : view.message);
    setCooldown(view.retryAfterSeconds);
  };

  const handleChange = async ({ currentPassword, newPassword }: ChangePasswordValues) => {
    setError(null);
    try {
      await setPassword.mutateAsync({ proof: { currentPassword }, newPassword });
      reset();
      setIsChanging(false);
      showSuccess(t('auth.methods.password.saved'));
    } catch (err: unknown) {
      fail(err);
    }
  };

  const cancelChange = () => {
    reset();
    setError(null);
    setIsChanging(false);
  };

  const requestCode = async (): Promise<boolean> => {
    setError(null);
    // Captcha invisible (WCAG 2.2 · 3.3.8): sin token válido no se pide el código.
    const captcha = await executeInvisibleCaptcha(SET_PASSWORD_ACTION);
    if (!captcha.success || !captcha.token) {
      setError(t('auth.accessError.captcha'));
      return false;
    }
    try {
      await sendCode.mutateAsync({ email, captchaToken: captcha.token });
      setCooldown(undefined);
      return true;
    } catch (err: unknown) {
      fail(err);
      return false;
    }
  };

  const handleStartSet = async () => {
    if (await requestCode()) setFlow({ step: 'code' });
  };

  const handleSet = async ({ password }: ResetPasswordFormValues) => {
    if (flow.step !== 'password') return;
    setError(null);
    try {
      await setPassword.mutateAsync({ proof: { reauthCode: flow.code }, newPassword: password });
      setFlow({ step: 'idle' });
      showSuccess(t('auth.methods.password.saved'));
    } catch (err: unknown) {
      fail(err);
      // Código incorrecto o vencido: se vuelve a pedir el código, no la contraseña.
      if (err instanceof ApiError && err.code === CODE_INVALID) setFlow({ step: 'code' });
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--color-text)]">
          <MethodIcon method="password" />
          {t('auth.methods.password.title')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">
          {hasPassword ? t('auth.methods.password.statusOn') : t('auth.methods.password.statusOff')}
        </p>
      </div>

      {error && (
        <div id={ERROR_ID} role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold">
          {error}
        </div>
      )}

      {hasPassword && !isChanging && (
        <Button type="button" variant="outline" disabled={!isOnline} onClick={() => setIsChanging(true)}>
          <Icon name="KeyRound" size={16} />
          <span>{t('auth.methods.password.changeStart')}</span>
        </Button>
      )}

      {hasPassword && isChanging && (
        <form onSubmit={handleSubmit(handleChange)} className="space-y-4" noValidate aria-label={t('auth.methods.password.changeTitle')}>
          <FormField label={t('auth.methods.password.current')} error={errors.currentPassword?.message} required>
            <Input {...register('currentPassword')} type="password" autoComplete="current-password" />
          </FormField>
          <FormField label={t('auth.methods.password.new')} error={errors.newPassword?.message} required>
            <Input {...register('newPassword')} type="password" autoComplete="new-password" />
          </FormField>
          <FormField label={t('auth.confirmPassword')} error={errors.confirmPassword?.message} required>
            <Input {...register('confirmPassword')} type="password" autoComplete="new-password" />
          </FormField>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button type="submit" variant="primary" disabled={!isOnline} isLoading={setPassword.isPending}>
              <Icon name="Save" size={16} />
              <span>{t('auth.methods.password.save')}</span>
            </Button>
            <Button type="button" variant="outline" onClick={cancelChange} disabled={setPassword.isPending}>
              <Icon name="X" size={16} />
              <span>{t('common.cancel')}</span>
            </Button>
          </div>
        </form>
      )}

      {!hasPassword && flow.step === 'idle' && (
        <Button type="button" variant="primary" disabled={!isOnline} onClick={() => void handleStartSet()} isLoading={sendCode.isPending}>
          <Icon name="KeyRound" size={16} />
          <span>{t('auth.methods.password.setStart')}</span>
        </Button>
      )}

      {!hasPassword && flow.step === 'code' && (
        <EmailCodeStep
          email={email}
          message={t('auth.methods.password.setCodeMessage', { email })}
          isVerifying={false}
          hasError={error !== null}
          errorId={ERROR_ID}
          resendCooldownSeconds={cooldown}
          // El código solo lo valida el servidor al guardar: aquí se guarda en memoria y se pide la contraseña.
          onVerify={(code) => {
            setError(null);
            setFlow({ step: 'password', code });
          }}
          onResend={async () => {
            await requestCode();
          }}
          onChangeEmail={() => {
            setError(null);
            setFlow({ step: 'idle' });
          }}
        />
      )}

      {!hasPassword && flow.step === 'password' && <ResetPasswordForm onSubmit={handleSet} isLoading={setPassword.isPending} />}
    </Card>
  );
};
