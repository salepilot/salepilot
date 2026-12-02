import { setUiErrorReader } from '@salepilot/ui/errors/errorReader';
import { z } from 'zod';

const errorBodySchema = z.object({ code: z.string().optional(), message: z.string().optional(), requestId: z.string().optional(), details: z.unknown().optional() });

/** Error de la API con el contrato `{ code, message, requestId }`. El `status` distingue 404, 403, 429 y fallos de servidor. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | undefined;
  readonly retryAfterSeconds: number | undefined;
  /** Detalle estructurado del servidor (por ejemplo `impacts`); se valida con Zod donde se usa, nunca se muestra crudo. */
  readonly details: unknown;

  constructor(status: number, code: string, message: string, requestId?: string, retryAfterSeconds?: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.retryAfterSeconds = retryAfterSeconds;
    this.details = details;
  }
}

/** Id de solicitud para soporte; undefined si el error no vino de la API. */
export const getRequestId = (error: unknown): string | undefined => (error instanceof ApiError ? error.requestId : undefined);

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

/** Lee un error con el formato del contrato; nunca expone el texto crudo del servidor a la pantalla. */
export const apiErrorFromResponse = async (response: Response): Promise<ApiError> => {
  let code = 'unknown_error';
  let message = '';
  let details: unknown;
  let requestId: string | undefined = response.headers.get('x-request-id') ?? undefined;
  try {
    const body = errorBodySchema.safeParse(JSON.parse(await response.clone().text()));
    if (body.success) {
      code = body.data.code ?? code;
      message = body.data.message ?? message;
      requestId = body.data.requestId ?? requestId;
      details = body.data.details;
    }
  } catch {
    // Cuerpo vacío o no JSON: se conserva el estado HTTP.
  }
  const retryHeader = Number.parseInt(response.headers.get('retry-after') ?? '', 10);
  return new ApiError(response.status, code, message, requestId, Number.isNaN(retryHeader) ? undefined : retryHeader, details);
};

// Los componentes compartidos (`packages/ui`) leen el estado y el id de solicitud de un error de la API con este lector.
setUiErrorReader({
  status: (error) => (error instanceof ApiError ? error.status : undefined),
  requestId: (error) => (error instanceof ApiError ? error.requestId : undefined),
});
