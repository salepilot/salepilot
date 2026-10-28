import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiClient, getAccessToken, setAccessToken } from '@/shared/api/client';
import { useQueryClient } from '@tanstack/react-query';
import { useRealtime } from '@/shared/realtime';
import { can, type PermissionAction } from './permissions';
import type { User, UserRole } from '@/shared/entitlements';

type AuthContextType = {
  user: User | null;
  isAuthenticated: boolean;
  isLoadingSession: boolean;
  inactivityWarning: boolean;
  login: (email: string, password?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  can: (action: PermissionAction) => boolean;
  dismissInactivityWarning: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const INACTIVITY_LIMIT_MS = 15 * 60 * 1000; // 15 minutes
const WARNING_OFFSET_MS = 2 * 60 * 1000; // Warn 2 minutes before

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [inactivityWarning, setInactivityWarning] = useState(false);
  const queryClient = useQueryClient();
  const { client: realtimeClient } = useRealtime();

  const lastActivityRef = useRef<number>(Date.now());
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const performLogoutLocal = useCallback(async () => {
    setAccessToken(null);
    setUser(null);
    queryClient.clear();
    realtimeClient.disconnect();
  }, [queryClient, realtimeClient]);

  const logout = useCallback(async () => {
    try {
      await apiClient.POST('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      await performLogoutLocal();
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({ type: 'LOGOUT' });
      }
    }
  }, [performLogoutLocal]);

  // Session initialization / restore on startup via /auth/refresh & /auth/me
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const refreshRes = await apiClient.POST('/auth/refresh');
        if (refreshRes.data && 'accessToken' in refreshRes.data && refreshRes.data.accessToken) {
          setAccessToken(refreshRes.data.accessToken);
          const meRes = await apiClient.GET('/auth/me');
          if (meRes.data && isMounted) {
            // Transform API user to view model
            const userData: User = {
              id: meRes.data.id,
              email: meRes.data.email,
              fullName: meRes.data.fullName,
              role: meRes.data.role as UserRole,
              tenantId: meRes.data.tenantId,
            };
            setUser(userData);
          }
        }
      } catch {
        // No active session or refresh failed
        setAccessToken(null);
        setUser(null);
      } finally {
        if (isMounted) {
          setIsLoadingSession(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  // BroadcastChannel for cross-tab logout synchronization
  useEffect(() => {
    if (typeof window !== 'undefined' && window.BroadcastChannel) {
      const channel = new BroadcastChannel('auth_sync');
      broadcastChannelRef.current = channel;

      channel.onmessage = (event) => {
        if (event.data && event.data.type === 'LOGOUT') {
          void performLogoutLocal();
        }
      };

      return () => {
        channel.close();
      };
    }
  }, [performLogoutLocal]);

  // Inactivity timeout handling
  useEffect(() => {
    if (!user) return;

    const resetTimer = () => {
      lastActivityRef.current = Date.now();
      if (inactivityWarning) {
        setInactivityWarning(false);
      }
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= INACTIVITY_LIMIT_MS) {
        void logout();
      } else if (elapsed >= INACTIVITY_LIMIT_MS - WARNING_OFFSET_MS && !inactivityWarning) {
        setInactivityWarning(true);
      }
    }, 10000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      window.clearInterval(interval);
    };
  }, [user, inactivityWarning, logout]);

  // Multi-tenant cache clearing on tenantId change
  const previousTenantIdRef = useRef<string | undefined>(user?.tenantId);
  useEffect(() => {
    if (user?.tenantId && previousTenantIdRef.current && user.tenantId !== previousTenantIdRef.current) {
      queryClient.clear();
    }
    previousTenantIdRef.current = user?.tenantId;
  }, [user?.tenantId, queryClient]);

  const login = async (emailOrUsername: string, password?: string): Promise<boolean> => {
    try {
      const res = await apiClient.POST('/auth/login', {
        body: {
          email: emailOrUsername.includes('@') ? emailOrUsername : `${emailOrUsername}@ejemplo.co`,
          password: password || 'ClaveSegura123!',
        },
      });

      if (res.data && 'accessToken' in res.data && res.data.accessToken) {
        setAccessToken(res.data.accessToken);
        if ('user' in res.data && res.data.user) {
          const apiUser = res.data.user;
          const userData: User = {
            id: apiUser.id,
            email: apiUser.email,
            fullName: apiUser.fullName,
            role: apiUser.role as UserRole,
            tenantId: apiUser.tenantId,
          };
          setUser(userData);
          realtimeClient.connect();
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  };

  const hasPermission = useCallback((action: PermissionAction): boolean => {
    return can(user?.role, action);
  }, [user?.role]);

  const dismissInactivityWarning = () => {
    lastActivityRef.current = Date.now();
    setInactivityWarning(false);
  };

  if (isLoadingSession) {
    return (
      <div className="fixed inset-0 bg-slate-950 flex flex-col items-center justify-center text-white z-50">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-4" />
        <h1 className="text-lg font-semibold tracking-wide">Iniciando sesión segura…</h1>
        <p className="text-xs text-slate-400 mt-1">Restaurando credenciales y canal en tiempo real</p>
      </div>
    );
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user && !!getAccessToken(),
        isLoadingSession,
        inactivityWarning,
        login,
        logout,
        can: hasPermission,
        dismissInactivityWarning,
      }}
    >
      {children}
      {inactivityWarning && (
        <div role="alertdialog" aria-modal="true" className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-lg p-6 max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">Aviso de inactividad</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Tu sesión está a punto de expirar por inactividad. ¿Deseas continuar trabajando?
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => void logout()}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
              >
                Cerrar sesión
              </button>
              <button
                onClick={dismissInactivityWarning}
                className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-md transition-colors shadow-sm"
              >
                Continuar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
