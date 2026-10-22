import { Link } from 'react-router-dom';
import { MailCheck, ArrowRight } from 'lucide-react';
import { Button, Card, PageShell } from '@/shared/ui';

export const VerifyEmailPage = () => {
  return (
    <div className="min-h-screen bg-[var(--color-surface-subtle)] flex items-center justify-center p-4">
      <PageShell
        title="Verifica tu Correo Electrónico"
        description="Confirma tu dirección de correo para acceder a todas las funciones"
      >
        <Card className="max-w-md w-full p-8 text-center space-y-6 mx-auto shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] mx-auto flex items-center justify-center">
            <MailCheck size={32} />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)]">
              Verifica tu Correo Electrónico
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed">
              Hemos enviado un enlace de confirmación a tu correo. Haz clic en el enlace recibido para validar tu cuenta.
            </p>
          </div>

          <div className="pt-2 space-y-3">
            <Link to="/login" className="block w-full">
              <Button variant="primary" fullWidth className="text-xs">
                <span>Ir al inicio de sesión</span>
                <ArrowRight size={16} className="ml-1.5" />
              </Button>
            </Link>
          </div>
        </Card>
      </PageShell>
    </div>
  );
};
