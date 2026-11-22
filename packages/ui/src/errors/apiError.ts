/**
 * Error de la API con el contrato `{ code, message, requestId }`, compartido por el panel y el Control Plane. Solo la
 * clase y su clasificación: cada cliente lee la respuesta y valida el cuerpo (Zod) por su cuenta. El `status`
 * distingue 404 de 403, 429 y fallos de servidor; nunca se muestra `message` (texto crudo del servidor) en pantalla.
 */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  /** Id de solicitud para soporte; cadena vacía si el servidor no lo envió. */
  readonly requestId: string;
  readonly details?: Record<string, unknown> | undefined;
  /** Segundos de espera sugeridos por `Retry-After` (429). */
  readonly retryAfterSeconds?: number | undefined;

  constructor(
    status: number,
    code: string,
    message: string,
    requestId: string,
    details?: Record<string, unknown> | undefined,
    retryAfterSeconds?: number | undefined,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    if (details !== undefined) this.details = details;
    if (retryAfterSeconds !== undefined) this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Id de solicitud para soporte; undefined si el error no vino de la API o el servidor no lo envió. */
export const getRequestId = (error: unknown): string | undefined =>
  error instanceof ApiError && error.requestId ? error.requestId : undefined;

export type ErrorKind = 'offline' | 'network' | 'unauthenticated' | 'forbidden' | 'not_found' | 'rate_limited' | 'server' | 'other';

/** Un fallo de `fetch` (sin respuesta) llega como TypeError: es «sin conexión» o «red», nunca un 404. */
export const classifyError = (error: unknown, online: boolean): ErrorKind => {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'unauthenticated';
    if (error.status === 403) return 'forbidden';
    if (error.status === 404) return 'not_found';
    if (error.status === 429) return 'rate_limited';
    if (error.status >= 500) return 'server';
    return 'other';
  }
  if (!online) return 'offline';
  return 'network';
};

/** Segundos de espera sugeridos por el servidor (`Retry-After`), con un mínimo de 1. */
export const retryAfterOf = (error: unknown): number | undefined =>
  error instanceof ApiError && error.retryAfterSeconds !== undefined ? Math.max(1, error.retryAfterSeconds) : undefined;
