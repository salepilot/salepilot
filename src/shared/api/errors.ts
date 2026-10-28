import { ApiError } from './client';

/** Id de solicitud del servidor para soporte; undefined si el error no vino de la API. */
export const getRequestId = (error: unknown): string | undefined =>
  error instanceof ApiError ? error.requestId : undefined;

/** Añade el id de solicitud al mensaje cuando existe; `label` ya viene traducido (p. ej. "ID de solicitud"). */
export const withRequestId = (message: string, error: unknown, label: string): string => {
  const requestId = getRequestId(error);
  return requestId ? `${message} (${label}: ${requestId})` : message;
};
