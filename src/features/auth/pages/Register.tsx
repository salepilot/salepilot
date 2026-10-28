import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, Button, Badge, FormField, Input, Checkbox } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useSignupMutation } from '../api/useAuthApi';
import { registerSchema, type RegisterFormValues } from '../model/registerValidation';
import { executeInvisibleCaptcha } from '@/shared/captcha';
import { analytics } from '@/shared/analytics';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { ShieldCheck, Check, AlertCircle } from 'lucide-react';
import { Trans } from 'react-i18next';

export const Register = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const signupMutation = useSignupMutation();
  const [isSuccess, setIsSuccess] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');

  // Fetch plan trial duration from server (source of truth, not hardcoded)
  const { data: plansData } = useQuery({
    queryKey: ['billing', 'plans', 'public'],
    queryFn: async () => {
      const res = await apiClient.GET('/billing/plans');
      return res.data?.items || [];
    },
    staleTime: 5 * 60_000,
  });

  const proPlan = plansData?.find((p) => p.id === 'plan_pro');
  const trialDays = proPlan?.trialDays || 14;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      acceptedTerms: false, // Explicit requirement: NOT pre-checked
    },
  });

  useEffect(() => {
    analytics.track('signup_started');
  }, []);

  const onSubmit = async (data: RegisterFormValues) => {
    setError(null);

    // WCAG 2.2 · 3.3.8 Non-interactive invisible captcha
    const captchaResult = await executeInvisibleCaptcha('signup');
    if (!captchaResult.success) {
      setError(captchaResult.error || t('auth.captchaError'));
      return;
    }

    try {
      await signupMutation.mutateAsync({
        companyName: data.companyName,
        fullName: data.fullName,
        email: data.email,
        password: data.password,
        acceptedTerms: data.acceptedTerms,
        captchaToken: captchaResult.token || 'captcha_token_verified',
      });

      analytics.track('signup_completed', {
        companyName: data.companyName,
      });

      setRegisteredEmail(data.email);
      setIsSuccess(true);
    } catch (err: unknown) {
      const apiErr = err as { status?: number; code?: string; message?: string };
      if (apiErr.status === 429) {
        setError(t('auth.tooManySignupAttempts'));
      } else if (apiErr.status === 422) {
        setError(apiErr.message || t('auth.verifyDataError'));
      } else {
        setError(apiErr.message || t('errors.network'));
      }
    }
  };

  if (isSuccess) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
        <Card className="w-full max-w-md p-6 sm:p-8 text-center space-y-5 shadow-xl">
          <div className="mx-auto w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center text-3xl">
            📧
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-[var(--color-text)]">{t('auth.checkEmailTitle')}</h1>
            {/* Neutral response preventing email enumeration */}
            <p className="text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed">
              {t('auth.checkEmailDescription', { days: trialDays })}
            </p>
            {registeredEmail && (
              <p className="text-xs font-semibold text-[var(--color-text)] bg-[var(--color-surface-subtle)] py-1.5 px-3 rounded-lg border border-[var(--color-border)] inline-block">
                {registeredEmail}
              </p>
            )}
          </div>
          <div className="pt-2">
            <Button variant="outline" fullWidth onClick={() => navigate('/login')}>
              {t('auth.backToLogin')}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
            <ShieldCheck className="w-4 h-4" />
            <span>{t('auth.trialNotice')}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight">
            {t('auth.startSellingWithAI')}
          </h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('auth.fullProAccess')}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 bg-red-50 text-red-700 text-xs rounded-xl flex items-center gap-2 border border-red-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            label={t('auth.companyName')}
            error={errors.companyName?.message}
            required
            htmlFor="companyName"
          >
            <Input
              id="companyName"
              {...register('companyName')}
              type="text"
              placeholder={t('auth.companyNamePlaceholder')}
              autoComplete="organization"
              aria-required="true"
            />
          </FormField>

          <FormField
            label={t('auth.name')}
            error={errors.fullName?.message}
            required
            htmlFor="fullName"
          >
            <Input
              id="fullName"
              {...register('fullName')}
              type="text"
              placeholder={t('auth.fullNamePlaceholder')}
              autoComplete="name"
              aria-required="true"
            />
          </FormField>

          <FormField
            label={t('auth.email')}
            error={errors.email?.message}
            required
            htmlFor="email"
          >
            <Input
              id="email"
              {...register('email')}
              type="email"
              placeholder={t('auth.emailExamplePlaceholder')}
              autoComplete="email"
              aria-required="true"
            />
          </FormField>

          <FormField
            label={t('auth.password')}
            error={errors.password?.message}
            required
            htmlFor="password"
            hint={
              <span className="flex items-center gap-1 text-[11px] text-[var(--color-text-subtle)]">
                <Check className="w-3 h-3 text-emerald-600" />
                <span>{t('auth.passwordRule')}</span>
              </span>
            }
          >
            <Input
              id="password"
              {...register('password')}
              type="password"
              placeholder={t('auth.passwordPlaceholder')}
              autoComplete="new-password"
              aria-required="true"
            />
          </FormField>

          {/* Terms & Privacy Checkbox: NOT prechecked by default */}
          <div className="pt-1">
            <Checkbox
              {...register('acceptedTerms')}
              label={
                <span className="text-xs text-[var(--color-text-muted)] leading-tight">
                  <Trans
                    i18nKey="auth.acceptedTermsAndPrivacy"
                    components={[
                      <Link key="0" to="/terminos" target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary)] font-semibold hover:underline">
                        Términos y Condiciones
                      </Link>,
                      <span key="1" />,
                      <Link key="2" to="/privacidad" target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary)] font-semibold hover:underline">
                        Política de Tratamiento de Datos Personales
                      </Link>
                    ]}
                  />
                </span>
              }
              error={!!errors.acceptedTerms}
            />
            {errors.acceptedTerms && (
              <p className="text-xs text-red-600 mt-1">{errors.acceptedTerms.message}</p>
            )}
          </div>

          <Button
            variant="primary"
            fullWidth
            isLoading={signupMutation.isPending}
            type="submit"
            className="mt-3"
          >
            {t('auth.createAccountAndStartFree')}
          </Button>
        </form>

        <div className="text-center pt-3 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
          <span>{t('auth.hasAccountLong')}</span>
          <Link
            to="/login"
            className="font-bold text-[var(--color-primary)] hover:underline inline-flex items-center gap-0.5"
          >
            <span>{t('auth.hasAccount')}</span>
          </Link>
        </div>
      </Card>
    </div>
  );
};
