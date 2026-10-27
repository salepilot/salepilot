import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import type { UserRole } from '@/shared/entitlements';
import { ForbiddenPage } from '@/app/pages/ForbiddenPage';

type ExtendedRole = UserRole | 'owner' | 'agent' | 'manager';

export interface RequireAuthProps {
  children: React.ReactNode;
}

type ReturnLocation = {
  pathname: string;
  search?: string;
  hash?: string;
};

const isReturnLocation = (value: unknown): value is ReturnLocation => {
  if (typeof value !== 'object' || value === null || !('pathname' in value)) {
    return false;
  }

  const { pathname } = value;
  const search = 'search' in value ? value.search : undefined;
  const hash = 'hash' in value ? value.hash : undefined;
  return (
    typeof pathname === 'string' &&
    (search === undefined || typeof search === 'string') &&
    (hash === undefined || typeof hash === 'string')
  );
};

const getInternalReturnPath = (state: unknown, currentPath: string): string => {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return '/';
  }

  const from = state.from;
  if (
    !isReturnLocation(from) ||
    !from.pathname.startsWith('/') ||
    from.pathname.startsWith('//') ||
    from.pathname.includes('\\')
  ) {
    return '/';
  }

  const destination = new URL(
    `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`,
    'https://salepilot.local'
  );
  const path = `${destination.pathname}${destination.search}${destination.hash}`;
  return destination.origin === 'https://salepilot.local' && path !== currentPath
    ? path
    : '/';
};

export const RequireAuth = ({ children }: RequireAuthProps) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

export const GuestOnly = ({ children }: RequireAuthProps) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (isAuthenticated) {
    return (
      <Navigate
        to={getInternalReturnPath(location.state, location.pathname)}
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
