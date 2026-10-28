import { ApiError } from './client';

/** Id de solicitud del servidor para soporte; undefined si el error no vino de la API. */
export const getRequestId = (error: unknown): string | undefined =>
  error instanceof ApiError ? error.requestId : undefined;
