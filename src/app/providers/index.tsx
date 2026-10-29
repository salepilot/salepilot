import React from 'react';
import { QueryProvider } from '@/shared/api';
import { AppProvider } from './AppContext';
import { ThemeProvider } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';
import { AuthProvider, useAuth } from '@/features/auth';
import { SubscriptionProvider, useSubscription, EntitlementsProvider } from '@/shared/entitlements';
import { ErrorBoundary } from '@/app/errors';
import { RealtimeProvider, useRealtimeSync } from '@/shared/realtime';

const RealtimeSyncBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useRealtimeSync();
  return <>{children}</>;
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

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <ErrorBoundary>
      <QueryProvider>
        <AppProvider>
          <ThemeProvider>
            <ToastProvider>
              <RealtimeProvider>
                <RealtimeSyncBridge>
                  <AuthProvider>
                    <SubscriptionProvider>
                      <EntitlementsBridge>{children}</EntitlementsBridge>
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
