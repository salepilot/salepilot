import React, { useEffect, useState } from 'react';
import { t } from '@/shared/i18n';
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
  const [mockStartupError, setMockStartupError] = useState<Error | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && isMockingEnabled && !isReady) {
      import('@/mocks/browser')
        .then(({ startMockWorker }) => startMockWorker())
        .catch((error: unknown) => {
          setMockStartupError(
            error instanceof Error
              ? error
              : new Error(t('errorPages.mocksStartup'))
          );
        })
        .finally(() => {
          setIsReady(true);
        });
    }
  }, [isReady]);

  if (mockStartupError) {
    throw new Error(t('errorPages.mocksStartup'), {
      cause: mockStartupError,
    });
  }

  if (!isReady) {
    return null;
  }

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};
