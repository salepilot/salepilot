import React from 'react';
import { QueryProvider } from '@/shared/api';
import { AppProvider } from './AppContext';
import { ThemeProvider } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';
import { AuthProvider, useAuth } from '@/features/auth';
import { SubscriptionProvider, useSubscription, EntitlementsProvider } from '@/shared/entitlements';
import { SessionProvider } from '@/shared/session';
import { ErrorBoundary } from '@/app/errors';
import { RealtimeProvider, useRealtimeSync } from '@/shared/realtime';

const RealtimeSyncBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useRealtimeSync();
  return <>{children}</>;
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

export const AppProviders: React.FC<{ children: React.ReactNode; restoreSession?: boolean }> = ({ children, restoreSession = true }) => {
  return (
    <ErrorBoundary>
      <QueryProvider>
        <AppProvider>
          <ThemeProvider>
            <ToastProvider>
              <RealtimeProvider>
                <RealtimeSyncBridge>
                  <AuthProvider restoreSession={restoreSession}>
                    <SubscriptionProvider>
                      <SessionBridge>
                        <EntitlementsBridge>{children}</EntitlementsBridge>
                      </SessionBridge>
                    </SubscriptionProvider>
                  </AuthProvider>
                </RealtimeSyncBridge>
              </RealtimeProvider>
            </ToastProvider>
          </ThemeProvider>
        </AppProvider>
      </QueryProvider>
    </ErrorBoundary>
  );
};

export * from './AppContext';
export * from '@/shared/theme';
