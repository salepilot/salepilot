import { ApiError } from './client';

/** Id de solicitud del servidor para soporte; undefined si el error no vino de la API. */
export const getRequestId = (error: unknown): string | undefined => {
  if (!error || typeof error !== 'object') return undefined;
  const errObj = error as Record<string, unknown>;
  if ('requestId' in errObj && typeof errObj.requestId === 'string') {
    return errObj.requestId;
  }
  if ('response' in errObj && errObj.response && typeof errObj.response === 'object') {
    const respObj = errObj.response as Record<string, unknown>;
    if ('requestId' in respObj && typeof respObj.requestId === 'string') {
      return respObj.requestId;
    }
  }
  return undefined;
};

/** Añade el id de solicitud al mensaje cuando existe; `label` ya viene traducido (p. ej. "ID de solicitud"). */
export const withRequestId = (message: string, error: unknown, label: string): string => {
  const requestId = getRequestId(error);
  return requestId ? `${message} (${label}: ${requestId})` : message;
};
