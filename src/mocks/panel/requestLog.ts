/**
 * Registro en vivo de las peticiones que pasan por MSW. Vive solo en memoria (máximo 100 entradas)
 * y únicamente se alimenta en desarrollo; nunca guarda cuerpos, tokens ni datos de personas.
 */
export type RequestOutcome = 'pending' | 'mocked' | 'bypass' | 'unhandled' | 'error';

export interface RequestLogEntry {
  id: string;
  method: string;
  path: string;
  startedAt: number;
  durationMs: number | null;
  status: number | null;
  outcome: RequestOutcome;
  /** Escenario aplicado por el middleware de mocks (p. ej. «Sin conexión»). */
  scenario: string | null;
  /** `requestId` del cuerpo de error, para buscarlo en soporte. */
  apiRequestId: string | null;
  detail: string | null;
}

export const MAX_REQUEST_LOG_ENTRIES = 100;

const MAX_PATH_LENGTH = 160;
const MAX_DETAIL_LENGTH = 160;

let entries: RequestLogEntry[] = [];
let paused = false;
const listeners = new Set<() => void>();

const notify = (): void => {
  listeners.forEach((listener) => listener());
};

const safeUrl = (rawUrl: string): URL | null => {
  try {
    return new URL(rawUrl);
  } catch {
    return null;
  }
};

const describePath = (url: URL): string => {
  const value = `${url.pathname}${url.search}`;
  return value.length > MAX_PATH_LENGTH ? `${value.slice(0, MAX_PATH_LENGTH)}…` : value;
};

const truncate = (value: string, max: number): string =>
  value.length > max ? `${value.slice(0, max)}…` : value;

const createEntry = (requestId: string, request: Request, path: string): RequestLogEntry => ({
  id: requestId,
  method: request.method.toUpperCase(),
  path,
  startedAt: Date.now(),
  durationMs: null,
  status: null,
  outcome: 'pending',
  scenario: null,
  apiRequestId: null,
  detail: null,
});

const upsert = (entry: RequestLogEntry): void => {
  entries = [entry, ...entries.filter((candidate) => candidate.id !== entry.id)].slice(0, MAX_REQUEST_LOG_ENTRIES);
  notify();
};

const patch = (requestId: string, changes: Partial<RequestLogEntry>): void => {
  let changed = false;
  entries = entries.map((entry) => {
    if (entry.id !== requestId) return entry;
    changed = true;
    return { ...entry, ...changes };
  });
  if (changed) notify();
};

/** Solo se registran las rutas de la API; el resto de la red no aporta al diagnóstico. */
const isApiPath = (path: string): boolean => path.startsWith('/api/');

export const recordRequestStart = (requestId: string, request: Request): void => {
  if (paused) return;
  const url = safeUrl(request.url);
  if (!url) return;
  const path = describePath(url);
  if (!isApiPath(path)) return;
  if (entries.some((entry) => entry.id === requestId)) return;
  upsert(createEntry(requestId, request, path));
};

/** Marca el escenario aplicado por el middleware. */
export const annotateRequest = (requestId: string, scenario: string): void => {
  if (paused) return;
  patch(requestId, { scenario });
};

const readApiRequestId = async (requestId: string, response: Response): Promise<void> => {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return;
  try {
    const parsed: unknown = await response.clone().json();
    if (typeof parsed !== 'object' || parsed === null) return;
    const value = Object.getOwnPropertyDescriptor(parsed, 'requestId')?.value;
    if (typeof value === 'string' && value.length > 0) {
      patch(requestId, { apiRequestId: truncate(value, MAX_DETAIL_LENGTH) });
    }
  } catch {
    // Cuerpo vacío o no serializable: el diagnóstico sigue con el estado HTTP.
  }
};

export const recordRequestEnd = async (
  requestId: string,
  request: Request,
  response: Response,
  outcome: Exclude<RequestOutcome, 'pending' | 'unhandled' | 'error'> = 'mocked',
): Promise<void> => {
  if (paused) return;
  const url = safeUrl(request.url);
  if (!url) return;
  const path = describePath(url);
  if (!isApiPath(path)) return;

  const existing = entries.find((entry) => entry.id === requestId);
  const base = existing ?? createEntry(requestId, request, path);
  const failedNetwork = response.type === 'error' || response.status === 0;
  const status = response.status > 0 ? response.status : null;

  upsert({
    ...base,
    status,
    durationMs: Math.max(0, Date.now() - base.startedAt),
    outcome: failedNetwork ? 'error' : outcome,
    detail: failedNetwork ? 'Error de red (sin respuesta del servidor)' : base.detail,
  });

  if (status !== null && status >= 400) {
    await readApiRequestId(requestId, response);
  }
};

export const recordRequestUnhandled = (requestId: string, request: Request): void => {
  if (paused) return;
  const url = safeUrl(request.url);
  if (!url) return;
  const path = describePath(url);
  if (!isApiPath(path)) return;
  const existing = entries.find((entry) => entry.id === requestId);
  const base = existing ?? createEntry(requestId, request, path);
  upsert({
    ...base,
    durationMs: Math.max(0, Date.now() - base.startedAt),
    outcome: 'unhandled',
    detail: 'Petición sin handler (se dejó pasar a la red)',
  });
};

export const recordRequestException = (requestId: string, request: Request, error: Error): void => {
  if (paused) return;
  const url = safeUrl(request.url);
  if (!url) return;
  const path = describePath(url);
  if (!isApiPath(path)) return;
  const existing = entries.find((entry) => entry.id === requestId);
  const base = existing ?? createEntry(requestId, request, path);
  upsert({
    ...base,
    durationMs: Math.max(0, Date.now() - base.startedAt),
    outcome: 'error',
    detail: truncate(error.message || 'Error al resolver la petición', MAX_DETAIL_LENGTH),
  });
};

export const clearRequestLog = (): void => {
  entries = [];
  notify();
};

export const getRequestLogSnapshot = (): readonly RequestLogEntry[] => entries;

export const subscribeRequestLog = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const isRequestLogPaused = (): boolean => paused;

export const setRequestLogPaused = (value: boolean): void => {
  if (paused === value) return;
  paused = value;
  notify();
};
