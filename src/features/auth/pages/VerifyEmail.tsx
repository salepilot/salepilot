import { useEffect, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Card, Button, Spinner, Input, FormField } from '@/shared/ui';
import { CheckCircle2, XCircle, Clock, ArrowRight } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';
import { analytics } from '@/shared/analytics';
import { AUTH_PATHS, PANEL_PATHS } from '@/app/router/paths';
import { useVerifyEmailMutation } from '../api/useAuthApi';
import { AUTH_EVENTS } from '../model/auth.constants';
import { ResendWithCooldown } from '../components/ResendWithCooldown';

type VerificationState = 'loading' | 'success' | 'expired' | 'error';

const TOKEN_PARAM = 'token';
const TOKEN_EXPIRED_CODE = 'token_expired';
const ONBOARDING_PATH = `/${PANEL_PATHS.onboarding}`;

export const VerifyEmail = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get(TOKEN_PARAM);
  const [status, setStatus] = useState<VerificationState>(token ? 'loading' : 'error');
  const [resendEmail, setResendEmail] = useState('');
  const verifyMutation = useVerifyEmailMutation();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  // El enlace es de un solo uso: en desarrollo React monta dos veces y no debe consumirlo dos veces.
  const verifiedToken = useRef<string | null>(null);

  useEffect(() => {
    if (!token || verifiedToken.current === token) return;
    verifiedToken.current = token;
    verifyMutation.mutate(token, {
      onSuccess: () => {
        analytics.track(AUTH_EVENTS.emailVerified);
        setStatus('success');
      },
      onError: (error) => setStatus(error instanceof ApiError && error.code === TOKEN_EXPIRED_CODE ? 'expired' : 'error'),
    });
    // La verificación depende solo del token del enlace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    h1Ref.current?.focus();
  }, [status]);

  const heading = (title: string, description: string) => (
    <div className="space-y-1">
      <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
        {title}
      </h1>
      <p className="text-sm text-[var(--color-text-muted)]">{description}</p>
    </div>
  );

  const resendBlock = (label: string) => (
    <div className="text-left space-y-3 pt-1">
      <FormField label={label}>
        <Input type="email" autoComplete="email" placeholder={t('auth.emailExamplePlaceholder')} value={resendEmail} onChange={(event) => setResendEmail(event.target.value)} />
      </FormField>
      <ResendWithCooldown email={resendEmail} />
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4">
      <Card className="w-full max-w-md p-6 sm:p-8 text-center space-y-6">
        {status === 'loading' && (
          <div role="status" aria-busy="true" className="space-y-6">
            <div className="mx-auto w-16 h-16 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-2xl flex items-center justify-center">
              <Spinner size="lg" />
            </div>
            {heading(t('auth.verify.loadingTitle'), t('auth.verify.loadingDesc'))}
          </div>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="mx-auto w-12 h-12 text-[var(--color-success-text)]" aria-hidden="true" />
            {heading(t('auth.verify.successTitle'), t('auth.verify.successDesc'))}
            <div className="space-y-2 pt-2">
              <Button variant="primary" fullWidth onClick={() => navigate(ONBOARDING_PATH)}>
                <span>{t('auth.verify.configure')}</span>
                <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
              </Button>
              <Button variant="ghost" fullWidth onClick={() => navigate(AUTH_PATHS.login)}>
                {t('auth.goToLogin')}
              </Button>
            </div>
          </>
        )}

        {status === 'expired' && (
          <>
            <Clock className="mx-auto w-12 h-12 text-[var(--color-warning-text)]" aria-hidden="true" />
            {heading(t('auth.verify.expiredTitle'), t('auth.verify.expiredDesc'))}
            {resendBlock(t('auth.verify.emailLabel'))}
            <Button variant="ghost" fullWidth onClick={() => navigate(AUTH_PATHS.login)}>
              {t('auth.backToLogin')}
            </Button>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="mx-auto w-12 h-12 text-[var(--color-danger-text)]" aria-hidden="true" />
            {heading(t('auth.verify.errorTitle'), t('auth.verify.errorDesc'))}
            {resendBlock(t('auth.verify.resendEmailLabel'))}
            <Button variant="ghost" fullWidth onClick={() => navigate(AUTH_PATHS.login)}>
              {t('auth.backToLogin')}
            </Button>
          </>
        )}
      </Card>
    </div>
  );
};
