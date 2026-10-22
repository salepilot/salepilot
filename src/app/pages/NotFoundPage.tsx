import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Home, FileQuestion } from 'lucide-react';
import { Button, Card } from '@/shared/ui';

export const NotFoundPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-6 shadow-xl border-[var(--color-border)]">
        <div className="w-16 h-16 rounded-2xl bg-[var(--color-surface-subtle)] text-[var(--color-primary)] mx-auto flex items-center justify-center border border-[var(--color-border)]">
          <FileQuestion size={32} />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-extrabold tracking-widest text-[var(--color-primary)] uppercase">Error 404</span>
          <h1 className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight">
            Página no encontrada
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed">
            La ruta o contenido que buscas no existe o ha sido movido a otra ubicación en la plataforma SalePilot.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            fullWidth
            onClick={() => navigate(-1)}
            className="text-xs"
          >
            <ArrowLeft size={16} className="mr-1.5" />
            <span>Volver atrás</span>
          </Button>
          <Link to="/" className="w-full">
            <Button variant="primary" fullWidth className="text-xs">
              <Home size={16} className="mr-1.5" />
              <span>Ir al inicio</span>
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
};
