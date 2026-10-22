import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, Button, Badge, FormField, Input } from '@/shared/ui';
import { useAuth } from '../model/AuthContext';

export const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    localStorage.setItem('salepilot_remember_user', 'true');
    localStorage.setItem('salepilot_remembered_username', email.trim());

    setTimeout(async () => {
      await login(email, password);
      setIsLoading(false);
      navigate('/');
    }, 600);
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="success" className="mb-1">Prueba Gratuita 7 Días</Badge>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)]">Crear Cuenta</h1>
          <p className="text-xs text-[var(--color-text-muted)]">Prueba 7 días sin costo con 1 Bot de WhatsApp</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Nombre Completo" required>
            <Input
              type="text"
              placeholder="Ej. Carlos Martínez"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </FormField>

          <FormField label="Correo Electrónico" required>
            <Input
              type="email"
              placeholder="carlos@empresa.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </FormField>

          <FormField label="Contraseña" required>
            <Input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </FormField>

          <Button
            variant="primary"
            fullWidth
            isLoading={isLoading}
            type="submit"
            className="mt-2"
          >
            Registrarse y Comenzar Prueba
          </Button>
        </form>

        <div className="text-center pt-3 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
          <span>¿Ya tienes una cuenta registrada? </span>
          <Link
            to="/login"
            className="font-bold text-[var(--color-primary)] hover:underline inline-flex items-center gap-0.5"
          >
            <span>Inicia sesión</span>
          </Link>
        </div>
      </Card>
    </div>
  );
};
