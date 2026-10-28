import React, { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './queryClient';
import { isMockingEnabled } from '@/shared/config/env';

export interface QueryProviderProps {
  children: React.ReactNode;
}

export const QueryProvider: React.FC<QueryProviderProps> = ({ children }) => {
  const [isReady, setIsReady] = useState(() => {
    if (typeof window === 'undefined' || !isMockingEnabled) {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && isMockingEnabled && !isReady) {
      import('@/mocks/browser')
        .then(({ startMockWorker }) => startMockWorker())
        .catch(() => {
          // Fallback in case worker registration is blocked
        })
        .finally(() => {
          setIsReady(true);
        });
    }
  }, [isReady]);

  if (!isReady) {
    return null;
  }

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};
