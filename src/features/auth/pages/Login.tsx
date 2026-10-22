import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../model/AuthContext';
import { Card, Button, Badge, FormField, Input, Checkbox } from '@/shared/ui';
import { ArrowRight } from 'lucide-react';

export const Login = () => {
  const [email, setEmail] = useState(() => {
    return localStorage.getItem('salepilot_remembered_username') || '';
  });
  const [password, setPassword] = useState('');
  const [rememberUser, setRememberUser] = useState<boolean>(() => {
    return localStorage.getItem('salepilot_remember_user') === 'true';
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Por favor completa todos los campos.');
      return;
    }

    setIsLoading(true);
    setError('');

    if (rememberUser) {
      localStorage.setItem('salepilot_remember_user', 'true');
      localStorage.setItem('salepilot_remembered_username', email.trim());
    } else {
      localStorage.removeItem('salepilot_remember_user');
      localStorage.removeItem('salepilot_remembered_username');
    }

    setTimeout(async () => {
      const success = await login(email, password);
      setIsLoading(false);
      if (success) {
        navigate('/');
      } else {
        setError('Credenciales inválidas. Verifica tu usuario y contraseña.');
      }
    }, 400);
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="info" className="mb-1">Acceso Seguro</Badge>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)]">Bienvenido a SalePilot</h1>
          <p className="text-xs text-[var(--color-text-muted)]">Inicia sesión con tus credenciales de tienda</p>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold text-center border border-[var(--color-danger)]/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Usuario o Correo Electrónico" required>
            <Input
              type="text"
              placeholder="ejemplo@empresa.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </FormField>

          <FormField label="Contraseña" required>
            <Input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </FormField>

          <Checkbox
            label="Recordar usuario"
            checked={rememberUser}
            onChange={(e) => setRememberUser(e.target.checked)}
          />

          <Button
            variant="primary"
            fullWidth
            isLoading={isLoading}
            type="submit"
            className="mt-2"
          >
            Iniciar Sesión
          </Button>
        </form>

        <div className="text-center pt-3 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
          <span>¿No tienes una cuenta aún? </span>
          <Link
            to="/register"
            className="font-bold text-[var(--color-primary)] hover:underline inline-flex items-center gap-0.5"
          >
            <span>Regístrate gratis</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </Card>
    </div>
  );
};
