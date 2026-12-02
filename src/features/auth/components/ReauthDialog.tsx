import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Dialog, FormField, Icon, Input } from '@/shared/ui';
import { ApiError } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { executeInvisibleCaptcha } from '@/shared/captcha';
import { useForgotPasswordMutation, useReauthMutation } from '../api/useAuthApi';
import { describeAccessError } from '../model/accessErrors';
import { REAUTH_ACTION } from '../model/auth.constants';
import { EmailCodeStep } from './EmailCodeStep';

const ERROR_ID = 'reauth-error';
const HTTP_UNAUTHORIZED = 401;

interface ReauthDialogProps {
  isOpen: boolean;
  /** Con contraseña se pide la contraseña; sin ella, un código al correo de la sesión. */
  hasPassword: boolean;
  email: string;
  onClose: () => void;
  /** Recibe el token de reautenticación (5 minutos, un solo uso lógico: la acción sensible que lo pidió). */
  onConfirmed: (reauthToken: string) => void | Promise<void>;
}

/** «Confirma que eres tú»: paso previo a agregar una passkey o vincular Google. El token nunca se guarda. */
export const ReauthDialog = ({ isOpen, hasPassword, email, onClose, onConfirmed }: ReauthDialogProps) => {
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [cooldown, setCooldown] = useState<number | undefined>(undefined);
  const reauth = useReauthMutation();
  const sendCode = useForgotPasswordMutation();

  const schema = useMemo(() => z.object({ currentPassword: z.string().min(1, t('auth.validation.passwordRequired')) }), [t]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ currentPassword: string }>({ resolver: zodResolver(schema) });

  const close = () => {
    setError(null);
    setCodeSent(false);
    reset();
    onClose();
  };

  const fail = (err: unknown) => {
    const view = describeAccessError(err, t, 'auth.reauth.failed');
    setError(err instanceof ApiError && err.status === HTTP_UNAUTHORIZED ? t('auth.reauth.wrongPassword') : view.message);
    setCooldown(view.retryAfterSeconds);
  };

  const confirm = async (proof: { currentPassword: string } | { reauthCode: string }) => {
    setError(null);
    try {
      const token = await reauth.mutateAsync(proof);
      reset();
      setCodeSent(false);
      await onConfirmed(token);
    } catch (err: unknown) {
      fail(err);
    }
  };

  const requestCode = async (): Promise<boolean> => {
    setError(null);
    // Captcha invisible (WCAG 2.2 · 3.3.8): sin token válido no se pide el código.
    const captcha = await executeInvisibleCaptcha(REAUTH_ACTION);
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

  return (
    <Dialog isOpen={isOpen} onClose={close} maxWidth="sm" title={t('auth.reauth.title')} description={t('auth.reauth.description')} dismissible={!reauth.isPending}>
      <div className="space-y-4">
        {error && (
          <div id={ERROR_ID} role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold">
            {error}
          </div>
        )}

        {hasPassword && (
          <form onSubmit={handleSubmit(({ currentPassword }) => confirm({ currentPassword }))} className="space-y-4" noValidate>
            <FormField label={t('auth.reauth.passwordLabel')} error={errors.currentPassword?.message} required>
              <Input {...register('currentPassword')} type="password" autoComplete="current-password" />
            </FormField>
            <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
              <Button type="button" variant="outline" onClick={close} disabled={reauth.isPending}>
                <Icon name="X" size={16} />
                <span>{t('common.cancel')}</span>
              </Button>
              <Button type="submit" variant="primary" isLoading={reauth.isPending}>
                <Icon name="ShieldCheck" size={16} />
                <span>{t('auth.reauth.confirm')}</span>
              </Button>
            </div>
          </form>
        )}

        {!hasPassword && !codeSent && (
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
            <Button type="button" variant="outline" onClick={close}>
              <Icon name="X" size={16} />
              <span>{t('common.cancel')}</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={sendCode.isPending}
              onClick={() => {
                void requestCode().then((sent) => {
                  if (sent) setCodeSent(true);
                });
              }}
            >
              <Icon name="Mail" size={16} />
              <span>{t('auth.reauth.sendCode')}</span>
            </Button>
          </div>
        )}

        {!hasPassword && codeSent && (
          <EmailCodeStep
            email={email}
            message={t('auth.reauth.codeMessage', { email })}
            isVerifying={reauth.isPending}
            hasError={error !== null}
            errorId={ERROR_ID}
            resendCooldownSeconds={cooldown}
            onVerify={(code) => confirm({ reauthCode: code })}
            onResend={async () => {
              await requestCode();
            }}
            onChangeEmail={close}
          />
        )}
      </div>
    </Dialog>
  );
};
