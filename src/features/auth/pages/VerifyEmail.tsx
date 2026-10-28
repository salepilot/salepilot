import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Card, Button, Spinner, Input, FormField } from '@/shared/ui';
import { CheckCircle2, XCircle, Clock, ArrowRight, AlertCircle } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { useVerifyEmailMutation } from '../api/useAuthApi';
import { ResendWithCooldown } from '../components/ResendWithCooldown';
import { analytics } from '@/shared/analytics';

type VerificationState = 'loading' | 'success' | 'expired' | 'error';

export const VerifyEmail = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<VerificationState>('loading');
  const [resendEmailInput, setResendEmailInput] = useState('');
  const verifyMutation = useVerifyEmailMutation();

  useEffect(() => {
    if (!token) {
      setStatus('error');
      return;
    }

    const verify = async () => {
      try {
        await verifyMutation.mutateAsync(token);
        analytics.track('email_verified');
        setStatus('success');
      } catch (err: unknown) {
        const error = err as { code?: string; status?: number; message?: string };
        if (error.code === 'token_expired' || error.message?.toLowerCase().includes('expirado')) {
          setStatus('expired');
        } else {
          setStatus('error');
        }
      }
    };

    verify();
  }, [token]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-md p-6 sm:p-8 text-center space-y-6 shadow-xl">
        {status === 'loading' && (
          <>
            <div className="mx-auto w-16 h-16 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-2xl flex items-center justify-center">
              <Spinner size="lg" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold text-[var(--color-text)]">Verificando tu cuenta</h1>
              <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
                Estamos validando tu enlace de seguridad. Solo tomará unos segundos...
              </p>
            </div>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="mx-auto w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold text-[var(--color-text)]">¡Correo verificado!</h1>
              <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
                Tu cuenta ha sido activada correctamente con 14 días de prueba gratuita.
              </p>
            </div>
            <div className="space-y-2 pt-2">
              <Button
                variant="primary"
                fullWidth
                onClick={() => {
                  // Safe internal route redirection
                  navigate('/onboarding');
                }}
              >
                <span>Configurar mi negocio</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Button variant="ghost" fullWidth onClick={() => navigate('/login')}>
                Ir al inicio de sesión
              </Button>
            </div>
          </>
        )}

        {status === 'expired' && (
          <>
            <div className="mx-auto w-16 h-16 bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] rounded-2xl flex items-center justify-center">
              <Clock className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold text-[var(--color-text)]">El enlace ha expirado</h1>
              <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
                Por motivos de seguridad, los enlaces de verificación vencen después de un periodo de tiempo.
              </p>
            </div>

            <div className="text-left space-y-3 pt-1">
              <FormField label="Correo registrado" htmlFor="resend-email">
                <Input
                  id="resend-email"
                  type="email"
                  placeholder="tu@correo.com"
                  value={resendEmailInput}
                  onChange={(e) => setResendEmailInput(e.target.value)}
                />
              </FormField>
              <ResendWithCooldown email={resendEmailInput} />
            </div>

            <Button variant="ghost" fullWidth onClick={() => navigate('/login')}>
              Volver al inicio de sesión
            </Button>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="mx-auto w-16 h-16 bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-2xl flex items-center justify-center">
              <XCircle className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold text-[var(--color-text)]">Enlace no válido</h1>
              <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
                No pudimos verificar tu correo. El enlace puede haber sido modificado o ya fue utilizado.
              </p>
            </div>

            <div className="text-left space-y-3 pt-1">
              <FormField label="Ingresa tu correo para reenviar el enlace" htmlFor="error-resend-email">
                <Input
                  id="error-resend-email"
                  type="email"
                  placeholder="tu@correo.com"
                  value={resendEmailInput}
                  onChange={(e) => setResendEmailInput(e.target.value)}
                />
              </FormField>
              <ResendWithCooldown email={resendEmailInput} />
            </div>

            <Button variant="ghost" fullWidth onClick={() => navigate('/login')}>
              Volver al inicio de sesión
            </Button>
          </>
        )}
      </Card>
    </div>
  );
};
