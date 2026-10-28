import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { Button, Card, Badge } from '@/shared/ui';
import type { UserRole } from '@/shared/entitlements';

interface ForbiddenPageProps {
  requiredRoles?: (UserRole | 'owner' | 'agent' | 'manager')[];
  userRole?: string | undefined;
  requestId?: string;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Propietario (Owner)',
  admin: 'Administrador (Admin)',
  agent: 'Agente de Ventas (Agent)',
  manager: 'Gerente (Manager)',
  viewer: 'Visualizador (Viewer)',
};

export const ForbiddenPage = ({
  requiredRoles = ['admin'],
  userRole,
  requestId = 'req-403-access-denied',
}: ForbiddenPageProps) => {
  const navigate = useNavigate();

  const formattedRequired = requiredRoles
    .map((r) => ROLE_LABELS[r] || r)
    .join(' o ');

  const currentUserRoleLabel = userRole ? (ROLE_LABELS[userRole] || userRole) : 'Rol no asignado';

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-6 sm:p-8 text-center space-y-6 shadow-xl border-amber-200 dark:border-amber-900/50">
        <div className="w-16 h-16 rounded-2xl bg-[var(--color-warning-bg)] dark:bg-amber-950/40 text-[var(--color-warning-text)] dark:text-amber-400 mx-auto flex items-center justify-center border border-amber-200 dark:border-amber-800">
          <ShieldAlert size={32} />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Badge variant="warning">Error 403 - Sin Permiso</Badge>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)]">
            Acceso Restringido
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed">
            Se requiere el perfil de <strong className="text-[var(--color-text)]">{formattedRequired}</strong> para acceder a este recurso.
          </p>
          <div className="pt-2 p-3 bg-[var(--color-surface-subtle)] rounded-xl text-left text-xs space-y-1 border border-[var(--color-border)]">
            <p>
              <span className="font-semibold text-[var(--color-text-muted)]">Tu rol actual:</span>{' '}
              <strong className="text-[var(--color-primary)] font-bold">{currentUserRoleLabel}</strong>
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] font-mono">
              Request ID: {requestId}
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            fullWidth
            onClick={() => navigate(-1)}
            className="text-xs"
          >
            <ArrowLeft size={16} className="mr-1.5" />
            <span>Volver</span>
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
