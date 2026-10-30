import { useEffect, useRef, useState } from 'react';
import { authPath } from '@/shared/navigation';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Card } from '@/shared/ui';
import { ArrowRight } from 'lucide-react';
import { ApiError } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { executeInvisibleCaptcha } from '@/shared/captcha';
import { AccessEmailStep, AccessPasswordStep, EmailCodeStep } from '../components';
import { useRequestLoginCodeMutation, useVerifyLoginCodeMutation } from '../api/useAuthApi';
import { useAuth } from '../model/AuthContext';
import { describeAccessError } from '../model/accessErrors';
import { LOGIN_ACTION, LOGIN_STEP_TEXT } from '../model/auth.constants';
import { toSessionUser } from '../model/sessionUser';
import { type AccessEmailValues, type AccessPasswordValues } from '../model/validation';
import { getInternalReturnPath } from '../model/returnPath';

const CODE_UNAVAILABLE = 'AUTH_CODE_UNAVAILABLE';
const ERROR_ID = 'login-error';

/** Pasos del acceso. El correo vive solo en memoria; nunca se guarda en el navegador. */
type LoginState = { step: 'email'; email: string } | { step: 'password'; email: string } | { step: 'code'; email: string };

export const Login = () => {
  const { t } = useTranslation();
  const { login, startSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState<LoginState>({ step: 'email', email: '' });
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<number | undefined>(undefined);
  const [codeUnavailable, setCodeUnavailable] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const requestCode = useRequestLoginCodeMutation();
  const verifyCode = useVerifyLoginCodeMutation();

  // Foco al <h1> al cambiar de paso (WCAG 2.2).
  useEffect(() => {
    h1Ref.current?.focus();
  }, [state.step]);

  const goToReturnPath = () => navigate(getInternalReturnPath(location.state, ''), { replace: true });

  const fail = (err: unknown) => {
    const view = describeAccessError(err, t, 'auth.errorInvalidCredentials');
    setError(view.message);
    setCooldown(view.retryAfterSeconds);
  };

  const handleEmail = ({ email }: AccessEmailValues) => {
    // No se consulta al servidor: el paso 2 es idéntico para cualquier correo.
    setError(null);
    setState({ step: 'password', email });
  };

  const handlePassword = async ({ password }: AccessPasswordValues) => {
    setError(null);
    setIsSubmitting(true);
    try {
      const authenticated = await login(state.email, password);
      if (!authenticated) {
        setError(t('auth.errorInvalidCredentials'));
        return;
      }
      goToReturnPath();
    } catch (err: unknown) {
      fail(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendCode = async (): Promise<boolean> => {
    setError(null);
    // Captcha invisible (WCAG 2.2 · 3.3.8): sin token válido no se pide el código.
    const captcha = await executeInvisibleCaptcha(LOGIN_ACTION);
    if (!captcha.success || !captcha.token) {
      setError(t('auth.accessError.captcha'));
      return false;
    }
    try {
      await requestCode.mutateAsync({ email: state.email, captchaToken: captcha.token });
      setCooldown(undefined);
      return true;
    } catch (err: unknown) {
      // Presupuesto de correos agotado: se oculta el envío de códigos y se sugiere contraseña o Google.
      if (err instanceof ApiError && err.code === CODE_UNAVAILABLE) setCodeUnavailable(true);
      fail(err);
      return false;
    }
  };

  const handleRequestCode = async () => {
    if (await sendCode()) setState({ step: 'code', email: state.email });
    else setState({ step: 'password', email: state.email });
  };

  const handleVerify = async (code: string) => {
    setError(null);
    try {
      const session = await verifyCode.mutateAsync({ email: state.email, code });
      startSession(session.accessToken, toSessionUser(session.user));
      goToReturnPath();
    } catch (err: unknown) {
      fail(err);
    }
  };

  const stepText = LOGIN_STEP_TEXT[state.step];

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] px-layout-gutter py-section safe-padding-bottom">
      <Card className="w-full max-w-sm p-surface space-y-stack-md shadow-xl">
        <div className="text-center space-y-stack-sm">
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] outline-none">{t(stepText.title)}</h1>
          {stepText.subtitle && <p className="text-xs text-[var(--color-text-muted)]">{t(stepText.subtitle)}</p>}
        </div>

        {error && (
          <div id={ERROR_ID} role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold text-center border border-[var(--color-danger)]/20">
            {error}
          </div>
        )}

        {state.step === 'email' && (
          <AccessEmailStep
            initialEmail={state.email}
            isBusy={isGoogleBusy}
            onGoogleBusyChange={setIsGoogleBusy}
            onSubmit={handleEmail}
          />
        )}

        {state.step === 'password' && (
          <AccessPasswordStep
            email={state.email}
            isSubmitting={isSubmitting}
            canRequestCode={!codeUnavailable}
            isRequestingCode={requestCode.isPending}
            onSubmit={handlePassword}
            onRequestCode={handleRequestCode}
            onChangeEmail={() => {
              setError(null);
              setState({ step: 'email', email: state.email });
            }}
          />
        )}

        {state.step === 'code' && (
          <EmailCodeStep
            email={state.email}
            isVerifying={verifyCode.isPending}
            isResending={requestCode.isPending}
            hasError={error !== null}
            errorId={ERROR_ID}
            resendCooldownSeconds={cooldown}
            onVerify={handleVerify}
            onResend={async () => {
              await sendCode();
            }}
            onChangeEmail={() => {
              setError(null);
              setState({ step: 'password', email: state.email });
            }}
          />
        )}

        <div className="text-center pt-3 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
          <span>{t('auth.noAccountLong')}</span>
          <Link
            to={authPath.register()}
            className="font-bold text-[var(--color-primary)] hover:underline inline-flex items-center gap-0.5"
          >
            <span>{t('auth.registerButton')}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Card>
    </div>
  );
};
