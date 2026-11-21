import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { CpPermission } from '@salepilot/auth-rbac';
import { RETURN_PARAM, useSession } from '@/features/auth';
import { t } from '@/shared/i18n';
import { ErrorState } from '@/shared/ui';
import { BootSkeleton } from '../components/RouteSkeleton';
import { ForbiddenPage } from '../pages/ForbiddenPage';
import { CP_PATHS } from './routes.constants';

/**
 * Exige sesión. Mientras se restaura muestra el esqueleto de arranque (sin pasar por el acceso: sin parpadeo);
 * sin sesión redirige a acceso con la ruta pedida para volver a ella tras entrar.
 */
export const RequireSession = () => {
  const { status, restoreError, retryRestore } = useSession();
  const location = useLocation();

  if (status === 'restoring') return <BootSkeleton />;
  if (status === 'restore_error') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-4">
        <ErrorState error={restoreError} title={t('session.restoreFailedTitle')} onRetry={retryRestore} />
      </div>
    );
  }
  if (status === 'anonymous') {
    const target = `${location.pathname}${location.search}${location.hash}`;
    const search = target === CP_PATHS.home ? '' : `?${RETURN_PARAM}=${encodeURIComponent(target)}`;
    return <Navigate to={`${CP_PATHS.access}${search}`} replace />;
  }
  return <Outlet />;
};

/** Guarda por permiso (solo UX): sin permiso, pantalla «Sin permiso». El servidor decide; un 403 se trata igual. */
export const RequirePermission = ({ permission, children }: { permission: CpPermission; children: ReactNode }) => {
  const { can } = useSession();
  return can(permission) ? <>{children}</> : <ForbiddenPage />;
};
