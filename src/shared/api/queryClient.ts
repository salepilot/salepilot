import { QueryClient } from '@tanstack/react-query';
import { ApiError, STORE_SUSPENDED_CODE } from './client';

export const createQueryClient = (): QueryClient => {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError) {
            // Tienda suspendida por la plataforma: es un estado, no una falla pasajera.
            if (error.code === STORE_SUSPENDED_CODE) {
              return false;
            }
            // NUNCA reintentar en 4xx (400, 401, 402, 403, 404, 409, 422, 429)
            if (error.status >= 400 && error.status < 500) {
              return false;
            }
            // 5xx: un reintento rápido; más espera solo deja la pantalla vacía
            return failureCount < 2;
          }
          // Errores de red
          return failureCount < 2;
        },
        retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 2000),
      },
      mutations: {
        retry: false,
      },
    },
  });
};

export const queryClient = createQueryClient();
