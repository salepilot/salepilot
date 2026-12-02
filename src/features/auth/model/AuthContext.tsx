import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiClient, attemptTokenRefresh, getAccessToken, isImpersonatedSession, setAccessToken, setImpersonatedSession } from '@/shared/api/client';
import { apiEvents } from '@/shared/api/events';
import { useQueryClient } from '@tanstack/react-query';
import { useRealtime } from '@/shared/realtime';
import { isDevelopmentMode } from '@/shared/config/env';
import { DEV_SESSION_CHANGED_EVENT } from '@/shared/config/devPanel';
import { can, type PermissionAction } from '@/shared/permissions';
import type { User } from '@/shared/entitlements';
import { useTranslation } from '@/shared/i18n';
import { resetDismissedBanners } from '@/shared/hooks';
import { InactivityDialog } from '../components/InactivityDialog';
import { ACTIVITY_MESSAGE, AUTH_CHANNEL, EMPTY_SWITCH_RESPONSE, INACTIVITY_REASON, LOGOUT_MESSAGE, MISSING_AUTH_PROVIDER, SESSION_MESSAGE, UNKNOWN_MEMBERSHIP } from './auth.session.constants';
import { parseMemberships, type Membership } from './membership';
import { setImpersonation, type ImpersonationInfo } from './impersonationSession';
import { useInactivityGuard } from './useInactivityGuard';

type AuthContextType = {
  user: User | null;
  isAuthenticated: boolean;
  isLoadingSession: boolean;
  inactivityWarning: boolean;
  /** true si la última sesión se cerró por inactividad (solo en memoria); el login lo explica. */
  sessionEndedByInactivity?: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  /** Adopta una sesión que el servidor ya emitió (p. ej. al completar el registro). */
  /** Adopta la sesión; con redirectTo, GuestOnly manda a esa ruta en cuanto hay sesión (sin carreras con el router). */
  startSession: (accessToken: string, user: User, redirectTo?: string) => void;
  /**
   * Adopta la sesión suplantada que entregó el Control Plane. No se anuncia a otras pestañas ni se renueva: la persona
   * suplantada puede ser otra que la de este navegador.
   */
  startImpersonatedSession: (accessToken: string, user: User, info: ImpersonationInfo) => void;
  /** Ruta interna a la que ir justo después de iniciar sesión; null si no hay. */
  postAuthPath: string | null;
  clearPostAuthPath: () => void;
  /** Negocios de la persona (de GET /auth/me). */
  memberships: Membership[];
  /** Cambia de negocio: pide un token nuevo, vacía la caché y reconecta el tiempo real. */
  switchTenant: (tenantId: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (action: PermissionAction) => boolean;
  dismissInactivityWarning: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type RestoredSession = { user: User; memberships: Membership[] };

/** Sesión vigente según la cookie de renovación: token nuevo y perfil. `null` si no hay sesión. */
const readSession = async (): Promise<RestoredSession | null> => {
  const token = await attemptTokenRefresh();
  if (!token) return null;
  const { data } = await apiClient.GET('/auth/me');
  if (!data) return null;
  return {
    user: { id: data.id, email: data.email, fullName: data.fullName, role: data.role, tenantId: data.tenantId },
    memberships: parseMemberships(data.memberships),
  };
};

/** `restoreSession` = false en la tienda pública: no hay sesión del panel que restaurar ni pantalla de espera. */
export const AuthProvider = ({
  children,
  restoreSession = true,
  restoringFallback,
}: {
  children: React.ReactNode;
  restoreSession?: boolean;
  /**
   * Forma conocida de la ruta mientras se restaura la sesión (p. ej. el esqueleto de la entrada
   * pública). Sin él se usa el spinner global, reservado a las rutas del panel.
   */
  restoringFallback?: React.ReactNode;
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(restoreSession);
  const [sessionEndedByInactivity, setSessionEndedByInactivity] = useState(false);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const profileUserIdRef = useRef<string | null>(null);
  const [postAuthPath, setPostAuthPath] = useState<string | null>(null);
  const clearPostAuthPath = useCallback(() => setPostAuthPath(null), []);
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { client: realtimeClient } = useRealtime();

  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const userRef = useRef<User | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const announceSession = useCallback((sessionUser: Pick<User, 'id' | 'tenantId'>) => {
    broadcastChannelRef.current?.postMessage({ type: SESSION_MESSAGE, userId: sessionUser.id, tenantId: sessionUser.tenantId });
  }, []);

  const performLogoutLocal = useCallback(async () => {
    setAccessToken(null);
    setImpersonatedSession(false);
    setImpersonation(null);
    setUser(null);
    setMemberships([]);
    setPostAuthPath(null);
    profileUserIdRef.current = null;
    queryClient.clear();
    resetDismissedBanners();
    realtimeClient.disconnect();
  }, [queryClient, realtimeClient]);

  const closeSession = useCallback(async (reason?: typeof INACTIVITY_REASON) => {
    // Una sesión suplantada se cierra solo aquí: ni revoca la cookie de la persona de este navegador ni cierra sus otras pestañas.
    if (isImpersonatedSession()) {
      await performLogoutLocal();
      return;
    }
    try {
      await apiClient.POST('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      await performLogoutLocal();
      setSessionEndedByInactivity(reason === INACTIVITY_REASON);
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({ type: LOGOUT_MESSAGE, reason });
      }
    }
  }, [performLogoutLocal]);

  const logout = useCallback(() => closeSession(), [closeSession]);
  const expireByInactivity = useCallback(() => void closeSession(INACTIVITY_REASON), [closeSession]);
  const announceActivity = useCallback(() => broadcastChannelRef.current?.postMessage({ type: ACTIVITY_MESSAGE }), []);

  const { secondsLeft, keepAlive, registerRemoteActivity } = useInactivityGuard({
    enabled: !!user,
    onExpire: expireByInactivity,
    onActivity: announceActivity,
  });

  const adoptSession = useCallback((session: RestoredSession) => {
    profileUserIdRef.current = session.user.id;
    setUser(session.user);
    setMemberships(session.memberships);
  }, []);

  // Al arrancar se restaura la sesión con la cookie de renovación y el perfil.
  useEffect(() => {
    if (!restoreSession) return;
    let isMounted = true;
    void readSession()
      .then((session) => {
        if (session && isMounted) adoptSession(session);
      })
      .catch(() => {
        setAccessToken(null);
        setUser(null);
      })
      .finally(() => {
        if (isMounted) setIsLoadingSession(false);
      });

    return () => {
      isMounted = false;
    };
  }, [restoreSession, adoptSession]);

  // El servidor rechazó renovar: se cierra aquí y no queda nada del negocio en memoria.
  useEffect(
    () =>
      apiEvents.on('session_expired', () => {
        if (userRef.current) void performLogoutLocal();
      }),
    [performLogoutLocal],
  );

  // Otra pestaña cambió de persona o de negocio: se descarta lo de la anterior y se relee la sesión.
  const followOtherTab = useCallback(async () => {
    userRef.current = null;
    setIsLoadingSession(true);
    await performLogoutLocal();
    try {
      const session = await readSession();
      if (session) {
        adoptSession(session);
        realtimeClient.connect();
      }
    } catch {
      setAccessToken(null);
    } finally {
      setIsLoadingSession(false);
    }
  }, [adoptSession, performLogoutLocal, realtimeClient]);

  // BroadcastChannel for cross-tab logout synchronization
  useEffect(() => {
    if (typeof window !== 'undefined' && window.BroadcastChannel) {
      const channel = new BroadcastChannel(AUTH_CHANNEL);
      broadcastChannelRef.current = channel;

      channel.onmessage = (event) => {
        if (event.data && event.data.type === LOGOUT_MESSAGE) {
          void performLogoutLocal();
          setSessionEndedByInactivity(event.data.reason === INACTIVITY_REASON);
        } else if (event.data && event.data.type === ACTIVITY_MESSAGE) {
          registerRemoteActivity();
        } else if (event.data && event.data.type === SESSION_MESSAGE) {
          const current = userRef.current;
          if (current && (event.data.userId !== current.id || event.data.tenantId !== current.tenantId)) {
            void followOtherTab();
          }
        }
      };

      return () => {
        channel.close();
      };
    }
  }, [followOtherTab, performLogoutLocal, registerRemoteActivity]);

  // Tras iniciar sesión por contraseña, código o registro, la respuesta no trae los negocios: se piden a /auth/me.
  useEffect(() => {
    if (!user || profileUserIdRef.current === user.id) return;
    profileUserIdRef.current = user.id;
    let isActive = true;
    void apiClient
      .GET('/auth/me')
      .then((res) => {
        if (isActive && res.data) setMemberships(parseMemberships(res.data.memberships));
      })
      .catch(() => undefined);
    return () => {
      isActive = false;
    };
  }, [user]);

  // Solo desarrollo: el panel de pruebas cambió el rol que entrega el servidor simulado; se relee el perfil.
  useEffect(() => {
    if (!isDevelopmentMode) return;
    const onSessionChanged = () => {
      void apiClient
        .GET('/auth/me')
        .then((res) => {
          const me = res.data;
          if (!me) return;
          queryClient.clear();
          setUser((current) => (current ? { ...current, role: me.role, tenantId: me.tenantId } : current));
          setMemberships(parseMemberships(me.memberships));
        })
        .catch(() => undefined);
    };
    window.addEventListener(DEV_SESSION_CHANGED_EVENT, onSessionChanged);
    return () => window.removeEventListener(DEV_SESSION_CHANGED_EVENT, onSessionChanged);
  }, [queryClient]);

  const switchTenant = async (tenantId: string): Promise<void> => {
    let target = memberships.find((membership) => membership.tenantId === tenantId);
    if (user && !target) {
      // Un negocio al que la persona acaba de unirse (invitación aceptada) aún no está en la lista local: se relee el perfil.
      const profile = await apiClient.GET('/auth/me');
      const refreshed = parseMemberships(profile.data?.memberships);
      setMemberships(refreshed);
      target = refreshed.find((membership) => membership.tenantId === tenantId);
    }
    if (!user || !target) throw new Error(UNKNOWN_MEMBERSHIP);

    const res = await apiClient.POST('/auth/switch-tenant', { body: { tenantId } });
    if (!res.data) throw new Error(EMPTY_SWITCH_RESPONSE);

    // Contrato 4.9: reemplazar el token, vaciar la caché del negocio anterior y reconectar el tiempo real.
    setAccessToken(res.data.accessToken);
    queryClient.clear();
    realtimeClient.disconnect();
    setUser({ ...user, tenantId: res.data.activeTenantId, role: target.role, companyName: target.name });
    announceSession({ id: user.id, tenantId: res.data.activeTenantId });
    realtimeClient.connect();
  };

  const startSession = (accessToken: string, sessionUser: User, redirectTo?: string): void => {
    setPostAuthPath(redirectTo ?? null);
    setSessionEndedByInactivity(false);
    queryClient.clear();
    setAccessToken(accessToken);
    setUser(sessionUser);
    announceSession(sessionUser);
    realtimeClient.connect();
  };

  const startImpersonatedSession = (accessToken: string, sessionUser: User, info: ImpersonationInfo): void => {
    setPostAuthPath(null);
    setSessionEndedByInactivity(false);
    queryClient.clear();
    realtimeClient.disconnect();
    setImpersonatedSession(true);
    setImpersonation(info);
    setAccessToken(accessToken);
    profileUserIdRef.current = sessionUser.id;
    setUser(sessionUser);
    setMemberships([]);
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
        setSessionEndedByInactivity(false);
        queryClient.clear();
        setUser(userData);
        announceSession(userData);
        realtimeClient.connect();
        return true;
      }
    }
    return false;
  };

  const hasPermission = useCallback((action: PermissionAction): boolean => {
    return can(user?.role, action);
  }, [user?.role]);

  const inactivityWarning = secondsLeft !== null;

  if (isLoadingSession && restoringFallback) {
    return <>{restoringFallback}</>;
  }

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
        sessionEndedByInactivity,
        login,
        startSession,
        startImpersonatedSession,
        postAuthPath,
        clearPostAuthPath,
        memberships,
        switchTenant,
        logout,
        can: hasPermission,
        dismissInactivityWarning: keepAlive,
      }}
    >
      {children}
      <InactivityDialog secondsLeft={secondsLeft} onKeepWorking={keepAlive} onLogout={() => void logout()} />
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error(MISSING_AUTH_PROVIDER);
  return context;
};
