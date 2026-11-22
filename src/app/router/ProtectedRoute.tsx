import React from 'react';
import { authPath } from '@/shared/navigation';
import { Navigate, useLocation } from 'react-router-dom';
import { getInternalReturnPath, useAuth } from '@/features/auth';
import type { UserRole } from '@/shared/entitlements';
import { ForbiddenPage } from '@/app/pages/ForbiddenPage';
import { isAccessAllowed, roleSatisfies, rolesWithAccess, type RouteAccess } from './access';

type ExtendedRole = UserRole | 'owner' | 'agent' | 'manager';

export interface RequireAuthProps {
  children: React.ReactNode;
}

export const RequireAuth = ({ children }: RequireAuthProps) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={authPath.login()} state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

export const GuestOnly = ({ children }: RequireAuthProps) => {
  const { isAuthenticated, postAuthPath } = useAuth();
  const location = useLocation();

  if (isAuthenticated) {
    return (
      <Navigate
        to={postAuthPath ?? getInternalReturnPath(location.state, location.pathname)}
        replace
      />
    );
  }

  return <>{children}</>;
};

export interface RequireRoleProps {
  children: React.ReactNode;
  allowedRoles: ExtendedRole[];
}

export const RequireRole = ({ children, allowedRoles }: RequireRoleProps) => {
  const { user } = useAuth();

  if (!user) {
    return <ForbiddenPage requiredRoles={allowedRoles} userRole={undefined} />;
  }

  const userRole = user.role as string;
  const isAllowed = allowedRoles.some((role) => roleSatisfies(userRole, role));

  if (!isAllowed) {
    return <ForbiddenPage requiredRoles={allowedRoles} userRole={userRole} />;
  }

  return <>{children}</>;
};

export interface RequireAccessProps {
  children: React.ReactNode;
  access: RouteAccess;
}

/** Guarda por permiso (tabla única en `access.ts`). El servidor sigue decidiendo; la pantalla conserva su ErrorState de respaldo. */
export const RequireAccess = ({ children, access }: RequireAccessProps) => {
  const { user } = useAuth();

  if (!user || !isAccessAllowed(user.role, access)) {
    return <ForbiddenPage requiredRoles={rolesWithAccess(access)} userRole={user?.role} />;
  }

  return <>{children}</>;
};

export interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: ExtendedRole[];
}

export const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  return (
    <RequireAuth>
      {allowedRoles && allowedRoles.length > 0 ? (
        <RequireRole allowedRoles={allowedRoles}>{children}</RequireRole>
      ) : (
        children
      )}
    </RequireAuth>
  );
};

export default ProtectedRoute;
