import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, Button, FormField, Input, Checkbox } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { usePlanCatalog, PLAN_ID_PREFIX } from '@/shared/entitlements';
import { executeInvisibleCaptcha } from '@/shared/captcha';
import { analytics } from '@/shared/analytics';
import { Mail, Check, AlertCircle } from 'lucide-react';
import { useSignupMutation } from '../api/useAuthApi';
import { createRegisterSchema, type RegisterFormValues } from '../model/registerValidation';
import { AUTH_PATHS } from '@/app/router/paths';
import { AUTH_EVENTS, EXTERNAL_LINK_REL } from '../model/auth.constants';

const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_VALIDATION = 422;
const PRO_PLAN_ID = `${PLAN_ID_PREFIX}pro`;
const SIGNUP_ACTION = 'signup';

export const Register = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const signupMutation = useSignupMutation();
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);

  // Los días de prueba los define el servidor; si no responde, el texto no menciona cifras.
  const { data: plans } = usePlanCatalog();
  const trialDays = plans?.find((plan) => plan.id === PRO_PLAN_ID)?.trialDays;

  const schema = useMemo(() => createRegisterSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(schema),
    // Los términos nunca vienen preseleccionados.
    defaultValues: { acceptedTerms: false },
  });

  useEffect(() => {
    analytics.track(AUTH_EVENTS.signupStarted);
  }, []);

  useEffect(() => {
    h1Ref.current?.focus();
  }, [registeredEmail]);

  const onSubmit = async (data: RegisterFormValues) => {
    setError(null);

    // Captcha invisible (WCAG 2.2 · 3.3.8): sin token válido no se envía el registro.
    const captcha = await executeInvisibleCaptcha(SIGNUP_ACTION);
    if (!captcha.success || !captcha.token) {
      setError(captcha.error || t('auth.captchaMissingToken'));
      return;
    }

    try {
      await signupMutation.mutateAsync({
        companyName: data.companyName,
        fullName: data.fullName,
        email: data.email,
        password: data.password,
        acceptedTerms: data.acceptedTerms,
        captchaToken: captcha.token,
      });
      analytics.track(AUTH_EVENTS.signupCompleted);
      setRegisteredEmail(data.email);
    } catch (err: unknown) {
      const base =
        err instanceof ApiError && err.status === HTTP_TOO_MANY_REQUESTS
          ? t('auth.tooManySignupAttempts')
          : err instanceof ApiError && err.status === HTTP_VALIDATION
            ? t('auth.verifyDataError')
            : t('auth.signupError');
      setError(withRequestId(base, err, t('errors.requestId')));
    }
  };

  if (registeredEmail !== null) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4">
        <Card className="w-full max-w-md p-6 sm:p-8 text-center space-y-5">
          <Mail className="mx-auto w-10 h-10 text-[var(--color-success-text)]" aria-hidden="true" />
          <div className="space-y-2">
            <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
              {t('auth.checkEmailTitle')}
            </h1>
            {/* Respuesta neutra: no revela si el correo ya existía. */}
            <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
              {trialDays ? t('auth.checkEmailDescription', { days: trialDays }) : t('auth.checkEmailDescriptionNoDays')}
            </p>
            <p className="text-xs font-semibold text-[var(--color-text)] bg-[var(--color-surface-subtle)] py-1.5 px-3 rounded-lg border border-[var(--color-border)] inline-block break-all">
              {registeredEmail}
            </p>
          </div>
          <Button variant="outline" fullWidth onClick={() => navigate(AUTH_PATHS.login)}>
            {t('auth.backToLogin')}
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4">
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-success-bg)] text-[var(--color-success-text)]">
            {t('auth.trialNotice')}
          </p>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] tracking-tight outline-none">
            {t('auth.startSellingWithAI')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('auth.fullProAccess')}</p>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label={t('auth.companyName')} error={errors.companyName?.message} required>
            <Input {...register('companyName')} type="text" placeholder={t('auth.companyNamePlaceholder')} autoComplete="organization" />
          </FormField>

          <FormField label={t('auth.name')} error={errors.fullName?.message} required>
            <Input {...register('fullName')} type="text" placeholder={t('auth.fullNamePlaceholder')} autoComplete="name" />
          </FormField>

          <FormField label={t('auth.email')} error={errors.email?.message} required>
            <Input {...register('email')} type="email" placeholder={t('auth.emailExamplePlaceholder')} autoComplete="email" />
          </FormField>

          <FormField
            label={t('auth.password')}
            error={errors.password?.message}
            required
            hint={
              <span className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                <Check className="w-3 h-3 text-[var(--color-success-text)]" aria-hidden="true" />
                <span>{t('auth.passwordRule')}</span>
              </span>
            }
          >
            <Input {...register('password')} type="password" autoComplete="new-password" />
          </FormField>

          <div className="pt-1">
            <Checkbox
              {...register('acceptedTerms')}
              label={
                <span className="text-xs text-[var(--color-text-muted)] leading-tight">
                  {t('auth.acceptTermsPrefix')}{' '}
                  <Link to={AUTH_PATHS.terms} target="_blank" rel={EXTERNAL_LINK_REL} className="text-[var(--color-primary)] font-semibold underline">
                    {t('legalDocs.terms.title')}
                  </Link>{' '}
                  {t('auth.acceptTermsConnector')}{' '}
                  <Link to={AUTH_PATHS.privacy} target="_blank" rel={EXTERNAL_LINK_REL} className="text-[var(--color-primary)] font-semibold underline">
                    {t('legalDocs.privacy.title')}
                  </Link>
                  .
                </span>
              }
              error={!!errors.acceptedTerms}
            />
            {errors.acceptedTerms && (
              <p role="alert" className="text-xs text-[var(--color-danger-text)] mt-1">
                {errors.acceptedTerms.message}
              </p>
            )}
          </div>

          <Button variant="primary" fullWidth isLoading={signupMutation.isPending} type="submit" className="mt-3">
            {t('auth.createAccountAndStartFree')}
          </Button>
        </form>

        <p className="text-center pt-3 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
          <span>{t('auth.hasAccountLong')}</span>
          <Link to={AUTH_PATHS.login} className="font-bold text-[var(--color-primary)] underline">
            {t('auth.hasAccount')}
          </Link>
        </p>
      </Card>
    </div>
  );
};
