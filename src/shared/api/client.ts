import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from './schema';

let accessTokenInMemory: string | null = null;

export const getAccessToken = (): string | null => accessTokenInMemory;
export const setAccessToken = (token: string | null): void => {
  accessTokenInMemory = token;
};

export class ApiError extends Error {
  code: string;
  status: number;
  requestId: string;
  details?: Record<string, unknown> | undefined;

  constructor(
    status: number,
    code: string,
    message: string,
    requestId: string,
    details?: Record<string, unknown> | undefined
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export const apiClient = createClient<paths>({
  baseUrl: '/api/v1',
});

const apiMiddleware: Middleware = {
  onRequest({ request, schemaPath }) {
    request.headers.set('X-Requested-With', 'XMLHttpRequest');

    if (accessTokenInMemory) {
      request.headers.set('Authorization', `Bearer ${accessTokenInMemory}`);
    }

    if (schemaPath.startsWith('/auth/')) {
      return new Request(request, { credentials: 'include' });
    }

    return request;
  },

  async onResponse({ response }) {
    if (!response.ok) {
      let code = 'unknown_error';
      let message = 'Ocurrió un error inesperado al procesar la solicitud.';
      let requestId = `req_${Math.random().toString(36).substring(2, 9)}`;
      let details: Record<string, unknown> | undefined = undefined;

      try {
        const errorData = await response.clone().json();
        if (errorData && typeof errorData === 'object') {
          if (typeof errorData.code === 'string') code = errorData.code;
          if (typeof errorData.message === 'string') message = errorData.message;
          if (typeof errorData.requestId === 'string') requestId = errorData.requestId;
          if (errorData.details && typeof errorData.details === 'object') {
            details = errorData.details as Record<string, unknown>;
          }
        }
      } catch {
        // Fallback for non-JSON response errors
      }

      throw new ApiError(response.status, code, message, requestId, details);
    }
  },
};

apiClient.use(apiMiddleware);
