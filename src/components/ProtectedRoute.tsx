import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types/auth';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Card, Button, Badge } from './ui';

export const ProtectedRoute = ({
  children,
  allowedRoles
}: {
  children: React.ReactNode;
  allowedRoles: UserRole[];
}) => {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (user && !allowedRoles.includes(user.role)) {
    const roleLabels: Record<UserRole, string> = {
      admin: 'Administrador',
      manager: 'Ventas (Manager)',
      viewer: 'Visualizador'
    };

    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <Card className="max-w-md w-full p-6 sm:p-8 text-center space-y-4 shadow-lg border-amber-100">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
            <ShieldAlert size={28} />
          </div>
          <div>
            <Badge variant="warning" className="mb-2">Acceso Restringido</Badge>
            <h2 className="text-xl font-bold text-gray-900">
              Se Requiere Perfil de {allowedRoles.map(r => roleLabels[r]).join(' o ')}
            </h2>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              Tu cuenta actual ({user.name}) tiene asignado el perfil de <strong className="text-gray-800">{roleLabels[user.role]}</strong>, el cual no tiene permisos para acceder a esta sección.
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              fullWidth
              onClick={() => window.history.back()}
              className="text-xs"
            >
              <ArrowLeft size={14} /> <span>Volver</span>
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={() => window.location.href = '/'}
              className="text-xs"
            >
              Ir al Inicio
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
};
