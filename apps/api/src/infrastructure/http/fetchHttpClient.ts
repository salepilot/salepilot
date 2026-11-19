import { UpstreamError, type HttpClient, type HttpRequest, type HttpResponse } from '../../shared/http/httpClient.js';

export interface FetchHttpClientOptions {
  /** Nombre del proveedor, solo para los errores (`Resend`, `R2`, `Wompi`…). */
  provider: string;
  defaultTimeoutMs: number;
  defaultRetries: number;
  /** Pruebas: `fetch` y espera inyectables. */
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const SAFE_METHODS = new Set(['GET', 'PUT', 'DELETE']);
const BASE_DELAY_MS = 200;
const MAX_DELAY_MS = 5000;

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** `Retry-After` en segundos (la forma que usan los proveedores); se limita para no bloquear una petición. */
const retryAfterMs = (headers: Readonly<Record<string, string>>): number | null => {
  const seconds = Number(headers['retry-after']);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.min(seconds * 1000, MAX_DELAY_MS) : null;
};

/** El cuerpo superó `maxBytes`: se deja de leer y no se reintenta. */
class BodyTooLarge extends Error {}

/** Lee el cuerpo; con `maxBytes` corta en cuanto lo supera (por `content-length` o por lo ya leído) sin cargarlo entero. */
const readBody = async (response: Response, maxBytes: number | undefined): Promise<Uint8Array> => {
  if (maxBytes === undefined) return new Uint8Array(await response.arrayBuffer());
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    throw new BodyTooLarge();
  }
  if (response.body === null) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new BodyTooLarge();
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
};

const toResponse = (provider: string, status: number, headers: Record<string, string>, bytes: Uint8Array): HttpResponse => {
  const text = (): string => new TextDecoder().decode(bytes);
  return {
    status,
    ok: status >= 200 && status < 300,
    headers,
    bytes: () => bytes,
    text,
    json: () => {
      try {
        return JSON.parse(text());
      } catch {
        throw new UpstreamError(provider, 'invalid_response', status);
      }
    },
  };
};

/**
 * Cliente sobre `fetch` con tiempo límite por intento y reintentos con espera exponencial más variación. Los
 * reintentos solo ocurren con métodos repetibles; un `POST` exige `idempotent: true` de quien llama.
 */
export const createFetchHttpClient = (options: FetchHttpClientOptions): HttpClient => {
  const doFetch = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;

  const attempt = async (request: HttpRequest): Promise<HttpResponse> => {
    try {
      const response = await doFetch(request.url, {
        method: request.method,
        headers: request.headers,
        body: request.body,
        signal: AbortSignal.timeout(request.timeoutMs ?? options.defaultTimeoutMs),
        // Nunca se sigue una redirección con credenciales: la respuesta se devuelve tal cual.
        redirect: 'manual',
      });
      const headers: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      return toResponse(options.provider, response.status, headers, await readBody(response, request.maxBytes));
    } catch (error) {
      if (error instanceof BodyTooLarge) throw new UpstreamError(options.provider, 'too_large');
      const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      throw new UpstreamError(options.provider, timedOut ? 'timeout' : 'network');
    }
  };

  return {
    request: async (request) => {
      const retries = SAFE_METHODS.has(request.method) || request.idempotent === true ? (request.retries ?? options.defaultRetries) : 0;
      for (let tries = 0; ; tries += 1) {
        const last = tries >= retries;
        let response: HttpResponse | null = null;
        let failure: UpstreamError | null = null;
        try {
          response = await attempt(request);
        } catch (error) {
          failure = error instanceof UpstreamError ? error : new UpstreamError(options.provider, 'network');
        }
        if (response && !(RETRYABLE_STATUS.has(response.status) && !last)) {
          return response;
        }
        if (failure && (last || failure.kind === 'too_large')) {
          throw failure;
        }
        const backoff = Math.min(BASE_DELAY_MS * 2 ** tries, MAX_DELAY_MS);
        const wait = (response ? retryAfterMs(response.headers) : null) ?? backoff * (0.5 + random() / 2);
        await sleep(wait);
      }
    },
  };
};
