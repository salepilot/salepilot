import React, { useEffect } from 'react';
import { QueryProvider } from '@/shared/api';
import { AppProvider } from './AppContext';
import { MaintenanceProvider } from './MaintenanceContext';
import type { MaintenanceWindow } from '../surface';
import { ThemeProvider, type ResolvedTheme } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';
import { AuthProvider, useAuth } from '@/features/auth';
import { SubscriptionProvider, useSubscription, EntitlementsProvider } from '@/shared/entitlements';
import { SessionProvider } from '@/shared/session';
import { ErrorBoundary } from '@/app/errors';
import { RealtimeProvider, useRealtime, useRealtimeSync } from '@/shared/realtime';

const RealtimeSyncBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useRealtimeSync();
  return <>{children}</>;
};

/** Tras un minuto con la pestaña oculta se suelta el SSE; al volver se reconecta. */
const REALTIME_HIDDEN_DISCONNECT_MS = 60_000;

/** Abre el canal de tiempo real solo con sesión: en páginas públicas no hay SSE ni reintentos. */
const RealtimeSessionBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const { client } = useRealtime();

  useEffect(() => {
    if (!isAuthenticated) {
      client.disconnect();
      return;
    }

    client.connect();

    let hiddenTimer: number | null = null;
    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenTimer = window.setTimeout(() => client.disconnect(), REALTIME_HIDDEN_DISCONNECT_MS);
        return;
      }
      if (hiddenTimer) {
        window.clearTimeout(hiddenTimer);
        hiddenTimer = null;
      }
      client.connect();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (hiddenTimer) window.clearTimeout(hiddenTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, client]);

  return <>{children}</>;
};

/** Sin sesión no se piden plan ni entitlements (evita 401 en login, registro y landing). */
const SubscriptionBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  return <SubscriptionProvider enabled={isAuthenticated}>{children}</SubscriptionProvider>;
};

const SessionBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, logout } = useAuth();
  return (
    <SessionProvider user={user} isAuthenticated={isAuthenticated} logout={logout}>
      {children}
    </SessionProvider>
  );
};

const EntitlementsBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const subscription = useSubscription();

  return (
    <EntitlementsProvider
      user={user}
      isAuthenticated={isAuthenticated}
      subscription={subscription}
    >
      {children}
    </EntitlementsProvider>
  );
};

interface AppProvidersProps {
  children: React.ReactNode;
  restoreSession?: boolean | undefined;
  /** La tienda pública no tiene modo oscuro: su host fuerza el tema claro. */
  forcedTheme?: ResolvedTheme | undefined;
  /** Se muestra mientras se restaura la sesión cuando la ruta ya tiene forma conocida. */
  restoringFallback?: React.ReactNode | undefined;
  /** Ventana de mantenimiento publicada por el servidor. */
  maintenance?: MaintenanceWindow | undefined;
}

export const AppProviders: React.FC<AppProvidersProps> = ({
  children,
  restoreSession = true,
  forcedTheme,
  restoringFallback,
  maintenance,
}) => {
  return (
    <ErrorBoundary>
      <MaintenanceProvider value={maintenance ?? null}>
        <QueryProvider>
          <AppProvider>
            <ThemeProvider {...(forcedTheme ? { forcedTheme } : {})}>
              <ToastProvider>
                <RealtimeProvider>
                  <RealtimeSyncBridge>
                    <AuthProvider
                      restoreSession={restoreSession}
                      {...(restoringFallback ? { restoringFallback } : {})}
                    >
                      <RealtimeSessionBridge>
                        <SubscriptionBridge>
                          <SessionBridge>
                            <EntitlementsBridge>{children}</EntitlementsBridge>
                          </SessionBridge>
                        </SubscriptionBridge>
                      </RealtimeSessionBridge>
                    </AuthProvider>
                  </RealtimeSyncBridge>
                </RealtimeProvider>
              </ToastProvider>
            </ThemeProvider>
          </AppProvider>
        </QueryProvider>
      </MaintenanceProvider>
    </ErrorBoundary>
  );
};

export * from './AppContext';
export * from './MaintenanceContext';
export * from '@/shared/theme';
