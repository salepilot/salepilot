import { useState, useEffect, useRef } from 'react';
import { authPath, panelPath } from '@/shared/navigation';
import { useNavigate, useLocation } from 'react-router-dom';
import { Card, Icon, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { executeInvisibleCaptcha } from '@/shared/captcha';
import { analytics } from '@/shared/analytics';
import { useRequestSignupCodeMutation, useVerifySignupCodeMutation, useCompleteSignupMutation } from '../api/useAuthApi';
import { SignupEmailStep, EmailCodeStep, SignupDetailsStep } from '../components';
import { useAuth } from '../model/AuthContext';
import { AUTH_EVENTS, INVITATION_DETAILS_TEXT, SIGNUP_STEP_TEXT } from '../model/auth.constants';
import { toSessionUser } from '../model/sessionUser';
import { isGoogleSignupResume } from '../model/signupResume';
import { isInvitationFieldError, readInvitationToken } from '../model/invitation';
import { describeAccessError } from '../model/accessErrors';
import type { SignupDetailsValues, SignupDraft, SignupEmailValues } from '../model/signupValidation';

const SIGNUP_ACTION = 'signup';
const ERROR_ID = 'signup-error';
const TOTAL_STEPS = 3;
const EMPTY_DRAFT: SignupDraft = { fullName: '', businessName: '' };

/** Pasos del registro. El correo vive solo en memoria; nunca se guarda en el navegador. */
type SignupState = { step: 'email'; email: string } | { step: 'code'; email: string } | { step: 'details'; email: string };

const STEP_NUMBER: Record<SignupState['step'], number> = { email: 1, code: 2, details: 3 };

export const Register = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { startSession } = useAuth();
  const location = useLocation();
  // Con una invitación del equipo no se crea negocio: la persona entra al de la invitación.
  const invitationToken = readInvitationToken(location.state);
  // Tras «Continuar con Google» con una cuenta nueva, el servidor ya verificó la identidad: se salta al paso 3.
  const [state, setState] = useState<SignupState>(() => ({ step: isGoogleSignupResume(location.state) ? 'details' : 'email', email: '' }));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<number | undefined>(undefined);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  // Lo escrito en el paso 3 se conserva en memoria si la persona vuelve a corregir el correo.
  const [draft, setDraft] = useState<SignupDraft>(EMPTY_DRAFT);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const startedFromEmail = useRef(state.step === 'email');

  const requestCode = useRequestSignupCodeMutation();
  const verifyCode = useVerifySignupCodeMutation();
  const completeSignup = useCompleteSignupMutation();

  // Volver de Google ya en el paso 3 no es un registro que empiece: no se cuenta como inicio.
  useEffect(() => {
    if (startedFromEmail.current) analytics.track(AUTH_EVENTS.signupStarted);
  }, []);

  // Foco al <h1> al cambiar de paso (WCAG 2.2).
  useEffect(() => {
    h1Ref.current?.focus({ preventScroll: true });
  }, [state.step]);

  const fail = (err: unknown) => {
    const view = describeAccessError(err, t);
    setNotice(null);
    setError(isInvitationFieldError(err) ? t('auth.invitation.signupInvalid') : view.message);
    setCooldown(view.retryAfterSeconds);
    if (view.restart) setState({ step: 'email', email: state.email });
  };

  const sendCode = async (email: string): Promise<boolean> => {
    setError(null);
    setNotice(null);
    // Captcha invisible (WCAG 2.2 · 3.3.8): sin token válido no se pide el código.
    const captcha = await executeInvisibleCaptcha(SIGNUP_ACTION);
    if (!captcha.success || !captcha.token) {
      setError(t('auth.accessError.captcha'));
      return false;
    }
    try {
      await requestCode.mutateAsync({ email, captchaToken: captcha.token });
      setCooldown(undefined);
      return true;
    } catch (err: unknown) {
      fail(err);
      return false;
    }
  };

  const handleEmail = async ({ email }: SignupEmailValues) => {
    // Respuesta neutra: se avanza igual exista o no la cuenta.
    if (await sendCode(email)) setState({ step: 'code', email });
  };

  const handleVerify = async (code: string) => {
    setError(null);
    setNotice(null);
    try {
      await verifyCode.mutateAsync({ email: state.email, code });
      setState({ step: 'details', email: state.email });
    } catch (err: unknown) {
      fail(err);
    }
  };

  const handleResend = async () => {
    if (await sendCode(state.email)) setNotice(t('auth.signup.resent'));
  };

  const handleComplete = async (values: SignupDetailsValues) => {
    setError(null);
    try {
      const session = await completeSignup.mutateAsync({
        fullName: values.fullName,
        ...(invitationToken ? { invitationToken } : { businessName: values.businessName }),
        acceptTerms: true,
        ...(values.password !== '' ? { password: values.password } : {}),
      });
      // Quien se une a un negocio existente no empieza el onboarding de uno nuevo.
      const welcomePath = invitationToken ? panelPath.dashboard() : panelPath.welcome();
      startSession(session.accessToken, toSessionUser(session.user), welcomePath);
      analytics.track(AUTH_EVENTS.signupCompleted);
      navigate(welcomePath, { replace: true });
    } catch (err: unknown) {
      fail(err);
    }
  };

  const changeEmail = (nextDraft?: SignupDraft) => {
    setError(null);
    setNotice(null);
    if (nextDraft) setDraft(nextDraft);
    setState({ step: 'email', email: state.email });
  };

  const stepText = invitationToken && state.step === 'details' ? INVITATION_DETAILS_TEXT : SIGNUP_STEP_TEXT[state.step];

  return (
    <Card className="w-full p-surface space-y-stack-md">
        <div className="text-center space-y-stack-sm">
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('auth.signup.stepProgress', { current: STEP_NUMBER[state.step], total: TOTAL_STEPS })}
          </p>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] tracking-tight outline-none">
            {t(stepText.title)}
          </h1>
          {stepText.subtitle && <p className="text-sm text-[var(--color-text-muted)]">{t(stepText.subtitle)}</p>}
        </div>

        {invitationToken && (
          <p role="note" className="flex items-center gap-2 rounded-xl bg-[var(--color-primary)]/5 p-3 text-xs text-[var(--color-text-muted)]">
            <Icon size="sm" name="UserPlus" className="shrink-0 text-[var(--color-primary)]" />
            <span>{t('auth.invitation.signupNotice')}</span>
          </p>
        )}

        {error && (
          <div id={ERROR_ID} role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] text-xs rounded-xl flex items-center gap-2">
            <Icon size="sm" name="CircleAlert" className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && !error && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-[var(--color-success-bg)] p-3 text-xs text-[var(--color-success-text)]">
            <Icon size="sm" name="CircleCheck" className="shrink-0" />
            <span>{notice}</span>
          </p>
        )}

        {state.step === 'email' && (
          <SignupEmailStep
            initialEmail={state.email}
            isSubmitting={requestCode.isPending}
            isBusy={isGoogleBusy}
            onGoogleBusyChange={setIsGoogleBusy}
            onSubmit={handleEmail}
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
            hint={t('auth.signup.codeExpires')}
            onVerify={handleVerify}
            onResend={handleResend}
            onChangeEmail={() => changeEmail()}
          />
        )}

        {state.step === 'details' && (
          <SignupDetailsStep
            email={state.email}
            isSubmitting={completeSignup.isPending}
            initialDraft={draft}
            joiningTeam={invitationToken !== null}
            onSubmit={handleComplete}
            onChangeEmail={changeEmail}
          />
        )}

        <p className="pt-3 text-center text-xs text-[var(--color-text-muted)]">
          <span>{t('auth.hasAccountLong')}</span>
          <TextLink to={authPath.login()}>{t('auth.signInLink')}</TextLink>
        </p>
      </Card>
  );
};
