import React from 'react';
import { AppProvider } from './AppContext';
import { ThemeProvider } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';
import { AuthProvider, useAuth } from '@/features/auth';
import { SubscriptionProvider, useSubscription, EntitlementsProvider } from '@/shared/entitlements';
import { ErrorBoundary } from '@/app/errors';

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
      <AppProvider>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <SubscriptionProvider>
                <EntitlementsBridge>{children}</EntitlementsBridge>
              </SubscriptionProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </AppProvider>
    </ErrorBoundary>
  );
};

export * from './AppContext';
export * from '@/shared/theme';
