import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Card, Badge } from '@/shared/ui';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { LoginForm } from '../components/LoginForm';
import { useLoginMutation } from '../api/useAuthApi';
import { type LoginFormValues } from '../model/validation';
import { useState } from 'react';

export const Login = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const loginMutation = useLoginMutation();

  const from = (location.state as any)?.from?.pathname || '/';

  const handleLogin = async (data: LoginFormValues) => {
    setError(null);
    
    // Manage remember me
    if (data.remember) {
      localStorage.setItem('salepilot_remember_user', 'true');
      localStorage.setItem('salepilot_remembered_username', data.email);
    } else {
      localStorage.removeItem('salepilot_remember_user');
      localStorage.removeItem('salepilot_remembered_username');
    }

    try {
      await loginMutation.mutateAsync({
        email: data.email,
        password: data.password,
      });
      
      // Redirect to original destination, ensuring it's an internal path
      if (from.startsWith('/') && !from.startsWith('//')) {
        navigate(from, { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      if (err.status === 429) {
        setError(t('auth.errorTooManyAttempts'));
      } else {
        setError(t('auth.errorInvalidCredentials'));
      }
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="info" className="mb-1">{t('auth.secureAccess')}</Badge>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)]">{t('auth.loginTitle')}</h1>
          <p className="text-xs text-[var(--color-text-muted)]">{t('auth.loginSubtitle')}</p>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold text-center border border-[var(--color-danger)]/20">
            {error}
          </div>
        )}

        <LoginForm onSubmit={handleLogin} isLoading={loginMutation.isPending} />

        <div className="text-center">
          <Link
            to="/forgot-password"
            className="text-xs text-[var(--color-primary)] hover:underline font-medium"
          >
            {t('auth.forgotPassword')}
          </Link>
        </div>

        <div className="text-center pt-3 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
          <span>{t('auth.noAccountLong')}</span>
          <Link
            to="/register"
            className="font-bold text-[var(--color-primary)] hover:underline inline-flex items-center gap-0.5"
          >
            <span>{t('auth.registerButton')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </Card>
    </div>
  );
};
