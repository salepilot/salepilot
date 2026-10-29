import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, Badge, Button } from '@/shared/ui';
import { Mail, ArrowLeft } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';
import { useForgotPasswordMutation } from '../api/useAuthApi';
import { type ForgotPasswordFormValues } from '../model/validation';

export const ForgotPassword = () => {
  const { t } = useTranslation();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const forgotPasswordMutation = useForgotPasswordMutation();
  const navigate = useNavigate();

  const handleForgotPassword = async (data: ForgotPasswordFormValues) => {
    try {
      await forgotPasswordMutation.mutateAsync(data.email);
    } catch (err) {
      // Always treat as success for security reasons (neutral response)
    } finally {
      setIsSubmitted(true);
    }
  };

  if (isSubmitted) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
        <Card className="w-full max-w-sm p-6 sm:p-8 text-center space-y-5 shadow-xl">
          <div className="mx-auto w-16 h-16 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-2xl flex items-center justify-center">
            <Mail className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-[var(--color-text)]">{t('auth.checkEmailTitle')}</h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              {t('auth.checkEmailInstructions')}
            </p>
          </div>
          <Button variant="outline" fullWidth onClick={() => navigate('/login')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('auth.backToLogin')}
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="info" className="mb-1">{t('auth.forgotPasswordBadge')}</Badge>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)]">{t('auth.forgotPasswordTitle')}</h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('auth.forgotPasswordInstructions')}
          </p>
        </div>

        <ForgotPasswordForm 
          onSubmit={handleForgotPassword} 
          isLoading={forgotPasswordMutation.isPending} 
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
