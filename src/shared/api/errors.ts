import { getRequestId } from '@salepilot/ui/errors';

/** `getRequestId`, `classifyError` y `retryAfterOf` viven en packages/ui con `ApiError` (R10-CP-06). */
export { classifyError, getRequestId, retryAfterOf, type ErrorKind } from '@salepilot/ui/errors';

/** Añade el id de solicitud al mensaje cuando existe; `label` ya viene traducido (p. ej. "ID de solicitud"). */
export const withRequestId = (message: string, error: unknown, label: string): string => {
  const requestId = getRequestId(error);
  return requestId ? `${message} (${label}: ${requestId})` : message;
};
