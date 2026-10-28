import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Badge } from '@/shared/ui';
import { ArrowLeft } from 'lucide-react';
import { ApiError } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { executeInvisibleCaptcha } from '@/shared/captcha';
import { AUTH_PATHS } from '@/app/router/paths';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';
import { ResetPasswordForm } from '../components/ResetPasswordForm';
import { ResetPasswordDone } from '../components/ResetPasswordDone';
import { EmailCodeStep } from '../components/EmailCodeStep';
import { useForgotPasswordMutation, useResetPasswordMutation } from '../api/useAuthApi';
import { describeAccessError } from '../model/accessErrors';
import { FORGOT_PASSWORD_ACTION, RECOVER_STEP_TEXT } from '../model/auth.constants';
import { type ForgotPasswordFormValues, type ResetPasswordFormValues } from '../model/validation';

const ERROR_ID = 'recover-error';
const CODE_INVALID = 'AUTH_CODE_INVALID';

/** Pasos de la recuperación. Correo y código viven solo en memoria; nunca se guardan en el navegador. */
type RecoverState =
  | { step: 'email'; email: string }
  | { step: 'code'; email: string }
  | { step: 'password'; email: string; code: string }
  | { step: 'done' };

export const ForgotPassword = () => {
  const { t } = useTranslation();
  const [state, setState] = useState<RecoverState>({ step: 'email', email: '' });
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<number | undefined>(undefined);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const forgotPasswordMutation = useForgotPasswordMutation();
  const resetPasswordMutation = useResetPasswordMutation();

  // Foco al <h1> al cambiar de paso (WCAG 2.2).
  useEffect(() => {
    h1Ref.current?.focus();
  }, [state.step]);

  const fail = (err: unknown) => {
    const view = describeAccessError(err, t, 'auth.signupError');
    setError(view.message);
    setCooldown(view.retryAfterSeconds);
  };

  const sendInstructions = async (email: string): Promise<boolean> => {
    setError(null);
    // Captcha invisible (WCAG 2.2 · 3.3.8): sin token válido no se pide el correo.
    const captcha = await executeInvisibleCaptcha(FORGOT_PASSWORD_ACTION);
    if (!captcha.success || !captcha.token) {
      setError(t('auth.accessError.captcha'));
      return false;
    }
    try {
      await forgotPasswordMutation.mutateAsync({ email, captchaToken: captcha.token });
      setCooldown(undefined);
      return true;
    } catch (err: unknown) {
      fail(err);
      return false;
    }
  };

  const handleEmail = async ({ email }: ForgotPasswordFormValues) => {
    // Respuesta neutra: se avanza igual exista o no la cuenta.
    if (await sendInstructions(email)) setState({ step: 'code', email });
  };

  const handleReset = async ({ password }: ResetPasswordFormValues) => {
    if (state.step !== 'password') return;
    setError(null);
    try {
      await resetPasswordMutation.mutateAsync({ credential: { email: state.email, code: state.code }, password });
      setState({ step: 'done' });
    } catch (err: unknown) {
      fail(err);
      // Código incorrecto o vencido: se vuelve a pedir el código, no la contraseña.
      if (err instanceof ApiError && err.code === CODE_INVALID) setState({ step: 'code', email: state.email });
    }
  };

  if (state.step === 'done') return <ResetPasswordDone />;

  const stepText = RECOVER_STEP_TEXT[state.step];

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="info" className="mb-1">{t('auth.forgotPasswordBadge')}</Badge>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] outline-none">{t(stepText.title)}</h1>
          <p className="text-xs text-[var(--color-text-muted)]">{t(stepText.subtitle)}</p>
        </div>

        {error && (
          <div id={ERROR_ID} role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold text-center border border-[var(--color-danger)]/20">
            {error}
          </div>
        )}

        {state.step === 'email' && <ForgotPasswordForm onSubmit={handleEmail} isLoading={forgotPasswordMutation.isPending} />}

        {state.step === 'code' && (
          <EmailCodeStep
            email={state.email}
            message={t('auth.recover.codeMessage', { email: state.email })}
            isVerifying={false}
            hasError={error !== null}
            errorId={ERROR_ID}
            resendCooldownSeconds={cooldown}
            // El código solo lo valida el servidor al restablecer: aquí se guarda en memoria y se pide la contraseña.
            onVerify={(code) => {
              setError(null);
              setState({ step: 'password', email: state.email, code });
            }}
            onResend={async () => {
              await sendInstructions(state.email);
            }}
            onChangeEmail={() => {
              setError(null);
              setState({ step: 'email', email: state.email });
            }}
          />
        )}

        {state.step === 'password' && <ResetPasswordForm onSubmit={handleReset} isLoading={resetPasswordMutation.isPending} />}

        <div className="text-center">
          <Link
            to={AUTH_PATHS.login}
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary)] font-medium inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            {t('auth.backToLogin')}
          </Link>
        </div>
      </Card>
    </div>
  );
};
