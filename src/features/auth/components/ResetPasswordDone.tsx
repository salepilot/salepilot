import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Button, Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { AUTH_PATHS } from '@/app/router/paths';

/** Pantalla final de la recuperación: confirma el cambio y lleva al acceso (no inicia sesión). */
export const ResetPasswordDone = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus();
  }, []);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-sm p-6 sm:p-8 text-center space-y-5 shadow-xl">
        <div className="mx-auto w-16 h-16 bg-[var(--color-success-bg)] text-[var(--color-success)] rounded-2xl flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
        </div>
        <div className="space-y-1" role="status">
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] outline-none">{t('auth.passwordResetAllReady')}</h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('auth.passwordResetSuccess')}</p>
        </div>
        <Button variant="primary" fullWidth onClick={() => navigate(AUTH_PATHS.login)}>
          {t('auth.goToLogin')}
        </Button>
      </Card>
    </div>
  );
};
