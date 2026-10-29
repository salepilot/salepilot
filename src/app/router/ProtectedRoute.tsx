import React from 'react';
import { authPath } from '@/shared/navigation';
import { Navigate, useLocation } from 'react-router-dom';
import { getInternalReturnPath, useAuth } from '@/features/auth';
import type { UserRole } from '@/shared/entitlements';
import { ForbiddenPage } from '@/app/pages/ForbiddenPage';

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

  // Normalize role matching (map 'manager' to 'agent' or 'admin' as appropriate)
  const userRole = user.role as string;

  const isAllowed = allowedRoles.some((role) => {
    if (role === userRole) return true;
    // 'owner' has full permissions matching 'admin'
    if (userRole === 'owner' && (role === 'admin' || role === 'owner')) return true;
    if (userRole === 'admin' && role === 'owner') return true;
    // 'manager' maps to 'agent' or 'admin'
    if (userRole === 'manager' && (role === 'agent' || role === 'admin' || role === 'manager')) return true;
    if (userRole === 'agent' && role === 'manager') return true;
    return false;
  });

  if (!isAllowed) {
    return <ForbiddenPage requiredRoles={allowedRoles} userRole={userRole} />;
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
