import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

export const createQueryClient = (): QueryClient => {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError) {
            // NUNCA reintentar en 4xx (400, 401, 402, 403, 404, 409, 422, 429)
            if (error.status >= 400 && error.status < 500) {
              return false;
            }
            // 5xx: hasta 3 intentos
            return failureCount < 3;
          }
          // Errores de red
          return failureCount < 3;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
};

export const queryClient = createQueryClient();
