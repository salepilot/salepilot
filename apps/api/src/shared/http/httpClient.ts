/**
 * Cliente HTTP común de las integraciones (Resend, Turnstile, R2, Wompi, Meta, transportadoras…). Cada adaptador
 * lo recibe por inyección: así se prueba contra un servidor simulado y todas comparten tiempo límite, reintentos y
 * la regla de no registrar nunca cabeceras, cuerpos ni direcciones con secretos.
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface HttpRequest {
  method: HttpMethod;
  url: string;
  headers?: Readonly<Record<string, string>>;
  body?: string | URLSearchParams | Uint8Array;
  /** Tiempo máximo por intento. */
  timeoutMs?: number;
  /** Reintentos tras un error de red, de tiempo o 429/502/503/504. Cero = ninguno. */
  retries?: number;
  /**
   * `POST` y `PATCH` solo se reintentan si quien llama garantiza que repetirlos es seguro (clave de
   * idempotencia o efecto repetible). `GET`, `PUT` y `DELETE` ya lo son.
   */
  idempotent?: boolean;
  /** Tope del cuerpo de la respuesta: al pasarlo se corta la lectura y falla con `UpstreamError` de tipo `too_large`. */
  maxBytes?: number;
}

export interface HttpResponse {
  status: number;
  ok: boolean;
  headers: Readonly<Record<string, string>>;
  /** Cuerpo sin interpretar (archivos). */
  bytes(): Uint8Array;
  /** Cuerpo como texto. */
  text(): string;
  /** Cuerpo como JSON; `UpstreamError` de tipo `invalid_response` si no lo es. */
  json(): unknown;
}

export interface HttpClient {
  /** Devuelve la respuesta aunque sea 4xx o 5xx; solo lanza `UpstreamError` por red, tiempo o reintentos agotados. */
  request(request: HttpRequest): Promise<HttpResponse>;
}

export type UpstreamErrorKind = 'timeout' | 'network' | 'status' | 'invalid_response' | 'too_large';

/**
 * Fallo al hablar con un proveedor. Solo lleva el nombre del proveedor, el tipo y el estado HTTP: nunca la
 * dirección, las cabeceras ni el cuerpo, porque pueden contener secretos o datos personales.
 */
export class UpstreamError extends Error {
  readonly provider: string;
  readonly kind: UpstreamErrorKind;
  readonly status: number | null;

  constructor(provider: string, kind: UpstreamErrorKind, status: number | null = null) {
    super(`${provider}: ${kind}${status === null ? '' : ` ${status}`}`);
    this.name = 'UpstreamError';
    this.provider = provider;
    this.kind = kind;
    this.status = status;
  }
}
