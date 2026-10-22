import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button, Card, Input, FormField } from '@/shared/ui';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setIsSubmitted(true);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface-subtle)] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-6 mx-auto shadow-xl">
        <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] mx-auto flex items-center justify-center">
          <KeyRound size={32} />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)]">
            Recuperar Contraseña
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed">
            Ingresa tu dirección de correo electrónico registrada para recibir instrucciones de restablecimiento.
          </p>
        </div>

        {isSubmitted ? (
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl space-y-2">
            <CheckCircle2 size={24} className="text-emerald-600 dark:text-emerald-400 mx-auto" />
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              Instrucciones enviadas a {email}
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
              Revisa tu bandeja de entrada y carpeta de spam.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <FormField label="Correo Electrónico" required>
              <Input
                type="email"
                placeholder="tu-correo@empresa.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormField>

            <Button type="submit" variant="primary" fullWidth className="text-xs">
              Enviar Instrucciones
            </Button>
          </form>
        )}

        <div className="pt-2 border-t border-[var(--color-border)]">
          <Link to="/login" className="inline-flex items-center text-xs font-semibold text-[var(--color-primary)] hover:underline">
            <ArrowLeft size={14} className="mr-1" />
            <span>Volver al inicio de sesión</span>
          </Link>
        </div>
      </Card>
    </div>
  );
};
