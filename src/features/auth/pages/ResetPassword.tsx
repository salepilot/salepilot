import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Card, Badge, Button } from '@/shared/ui';
import { KeyRound, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { ResetPasswordForm } from '../components/ResetPasswordForm';
import { useResetPasswordMutation } from '../api/useAuthApi';
import { type ResetPasswordFormValues } from '../model/validation';

export const ResetPassword = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resetPasswordMutation = useResetPasswordMutation();

  const handleResetPassword = async (data: ResetPasswordFormValues) => {
    if (!token) {
      setError('Token de recuperación no válido o ausente.');
      return;
    }

    try {
      await resetPasswordMutation.mutateAsync({
        token,
        password: data.password,
      });
      setIsSuccess(true);
    } catch (err) {
      setError('El enlace ha vencido o es inválido. Por favor solicita uno nuevo.');
    }
  };

  if (isSuccess) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
        <Card className="w-full max-w-sm p-6 sm:p-8 text-center space-y-5 shadow-xl">
          <div className="mx-auto w-16 h-16 bg-[var(--color-success-bg)] text-[var(--color-success)] rounded-2xl flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-[var(--color-text)]">¡Todo listo!</h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              {t('auth.passwordResetSuccess')}
            </p>
          </div>
          <Button variant="primary" fullWidth onClick={() => navigate('/login')}>
            Ir al inicio de sesión
          </Button>
        </Card>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
        <Card className="w-full max-w-sm p-6 sm:p-8 text-center space-y-5 shadow-xl">
          <div className="mx-auto w-16 h-16 bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-2xl flex items-center justify-center">
            <KeyRound className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-[var(--color-text)]">Enlace Inválido</h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              No hemos encontrado un token de recuperación válido en la URL.
            </p>
          </div>
          <Button variant="outline" fullWidth onClick={() => navigate('/forgot-password')}>
            Solicitar nuevo enlace
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="info" className="mb-1">Seguridad</Badge>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)]">{t('auth.resetPasswordTitle')}</h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('auth.resetPasswordInstructions')}
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold text-center border border-[var(--color-danger)]/20">
            {error}
          </div>
        )}

        <ResetPasswordForm 
          onSubmit={handleResetPassword} 
          isLoading={resetPasswordMutation.isPending} 
        />

        <div className="text-center">
          <Link
            to="/login"
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary)] font-medium inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t('auth.backToLogin')}
          </Link>
        </div>
      </Card>
    </div>
  );
};
