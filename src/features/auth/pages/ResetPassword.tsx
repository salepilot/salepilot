import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Card, Badge, Button } from '@/shared/ui';
import { KeyRound, ArrowLeft } from 'lucide-react';
import { ApiError } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { AUTH_PATHS } from '@/app/router/paths';
import { ResetPasswordForm } from '../components/ResetPasswordForm';
import { ResetPasswordDone } from '../components/ResetPasswordDone';
import { useResetPasswordMutation } from '../api/useAuthApi';
import { describeAccessError } from '../model/accessErrors';
import { type ResetPasswordFormValues } from '../model/validation';

const TOKEN_PARAM = 'token';
const CODE_INVALID = 'AUTH_CODE_INVALID';

/** Restablecer con el enlace del correo. El token se lee una vez y se quita de la barra de direcciones. */
export const ResetPassword = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // El token se captura una vez y luego se quita de la URL.
  const [token] = useState<string | null>(() => searchParams.get(TOKEN_PARAM));
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resetPasswordMutation = useResetPasswordMutation();

  useEffect(() => {
    if (searchParams.has(TOKEN_PARAM)) navigate(AUTH_PATHS.resetPassword, { replace: true });
    h1Ref.current?.focus();
  }, [navigate, searchParams]);

  const handleResetPassword = async (data: ResetPasswordFormValues) => {
    if (!token) {
      setError(t('auth.tokenInvalid'));
      return;
    }

    try {
      await resetPasswordMutation.mutateAsync({ credential: { token }, password: data.password });
      setIsSuccess(true);
    } catch (err: unknown) {
      // Para el enlace, «código incorrecto» se explica como enlace vencido o inválido.
      setError(err instanceof ApiError && err.code === CODE_INVALID ? t('auth.linkExpiredOrInvalid') : describeAccessError(err, t, 'auth.linkExpiredOrInvalid').message);
    }
  };

  if (isSuccess) return <ResetPasswordDone />;

  if (!token) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
        <Card className="w-full max-w-sm p-6 sm:p-8 text-center space-y-5 shadow-xl">
          <div className="mx-auto w-16 h-16 bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-2xl flex items-center justify-center">
            <KeyRound className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] outline-none">{t('auth.invalidLinkTitle')}</h1>
            <p className="text-sm text-[var(--color-text-muted)]">{t('auth.invalidLinkDesc')}</p>
          </div>
          <Button variant="outline" fullWidth onClick={() => navigate(AUTH_PATHS.forgotPassword)}>
            {t('auth.requestNewLink')}
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="info" className="mb-1">{t('auth.securityBadge')}</Badge>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] outline-none">{t('auth.resetPasswordTitle')}</h1>
          <p className="text-xs text-[var(--color-text-muted)]">{t('auth.resetPasswordInstructions')}</p>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold text-center border border-[var(--color-danger)]/20">
            {error}
          </div>
        )}

        <ResetPasswordForm onSubmit={handleResetPassword} isLoading={resetPasswordMutation.isPending} />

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
