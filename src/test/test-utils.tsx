import React, { type ReactElement } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/shared/api/queryClient';

export const createTestQueryClient = () => {
  const client = createQueryClient();
  client.setDefaultOptions({
    queries: {
      retry: false,
      gcTime: 0,
    },
    mutations: {
      retry: false,
    },
  });
  return client;
};

import { AuthProvider } from '@/features/auth/model/AuthContext';
import { RealtimeProvider } from '@/shared/realtime';
import { SubscriptionProvider } from '@/shared/entitlements/SubscriptionContext';

const AllTheProviders = ({ children }: { children: React.ReactNode }) => {
  const [testClient] = React.useState(() => createTestQueryClient());
  return (
    <QueryClientProvider client={testClient}>
      <RealtimeProvider>
        <AuthProvider>
          <SubscriptionProvider>
            <BrowserRouter>{children}</BrowserRouter>
          </SubscriptionProvider>
        </AuthProvider>
      </RealtimeProvider>
    </QueryClientProvider>
  );
};

const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>
) => render(ui, { wrapper: AllTheProviders, ...options });

export * from '@testing-library/react';
export { customRender as render };
