import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiClient, getAccessToken, setAccessToken } from '@/shared/api/client';
import { useQueryClient } from '@tanstack/react-query';
import { useRealtime } from '@/shared/realtime';
import { can, type PermissionAction } from '@/shared/permissions';
import type { User } from '@/shared/entitlements';
import { Dialog, Button } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ACTIVITY_EVENTS, AUTH_CHANNEL, LOGOUT_MESSAGE, MISSING_AUTH_PROVIDER } from './auth.session.constants';

type AuthContextType = {
  user: User | null;
  isAuthenticated: boolean;
  isLoadingSession: boolean;
  inactivityWarning: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  /** Adopta una sesión que el servidor ya emitió (p. ej. al completar el registro). */
  startSession: (accessToken: string, user: User) => void;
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
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { client: realtimeClient } = useRealtime();

  const lastActivityRef = useRef<number>(0);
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
              role: meRes.data.role,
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
      const channel = new BroadcastChannel(AUTH_CHANNEL);
      broadcastChannelRef.current = channel;

      channel.onmessage = (event) => {
        if (event.data && event.data.type === LOGOUT_MESSAGE) {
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

    lastActivityRef.current = Date.now();
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, resetTimer));

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= INACTIVITY_LIMIT_MS) {
        void logout();
      } else if (elapsed >= INACTIVITY_LIMIT_MS - WARNING_OFFSET_MS && !inactivityWarning) {
        setInactivityWarning(true);
      }
    }, 10000);

    return () => {
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, resetTimer));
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

  const startSession = (accessToken: string, sessionUser: User): void => {
    setAccessToken(accessToken);
    setUser(sessionUser);
    realtimeClient.connect();
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    const res = await apiClient.POST('/auth/login', {
      body: {
        email,
        password,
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
          role: apiUser.role,
          tenantId: apiUser.tenantId,
        };
        setUser(userData);
        realtimeClient.connect();
        return true;
      }
    }
    return false;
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
      <div role="status" className="fixed inset-0 bg-[var(--color-surface-subtle)] flex flex-col items-center justify-center text-[var(--color-text)] z-50">
        <div aria-hidden="true" className="w-12 h-12 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin mb-4" />
        <h1 className="text-lg font-semibold">{t('session.restoringTitle')}</h1>
        <p className="text-xs text-[var(--color-text-muted)] mt-1">{t('session.restoringDesc')}</p>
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
        startSession,
        logout,
        can: hasPermission,
        dismissInactivityWarning,
      }}
    >
      {children}
      <Dialog isOpen={inactivityWarning} onClose={dismissInactivityWarning} maxWidth="sm" title={t('session.inactivityTitle')} description={t('session.inactivityBody')} showCloseButton={false}>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => void logout()}>
            {t('session.logout')}
          </Button>
          <Button variant="primary" onClick={dismissInactivityWarning}>
            {t('session.keepWorking')}
          </Button>
        </div>
      </Dialog>
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error(MISSING_AUTH_PROVIDER);
  return context;
};
