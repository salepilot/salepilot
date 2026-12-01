import { delay, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import type { CpPermission } from '@salepilot/auth-rbac';
import { findMockAccountById } from './accounts';
import { hasScenario } from './scenarios';

/**
 * Piezas comunes de los mocks de administración. Reproducen las formas del servidor real: errores
 * `{ code, message, requestId, details? }` con los mismos códigos del catálogo (`rate_limit_exceeded`,
 * `internal_server_error`, `validation_failed` con `details.field/error/fields`…).
 */
export type CpAccount = components['schemas']['CpAccount'];

const ACCESS_PREFIX = 'mock.';
const SLOW_MS = 2_500;
const RETRY_AFTER_SECONDS = '30';
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
export const REASON_MIN = 10;
export const REASON_MAX = 500;

export const requestId = (): string => `req_mock_${Math.random().toString(36).slice(2, 9)}`;

export const fail = (status: number, code: string, message: string, extra: Record<string, unknown> = {}, headers?: Record<string, string>) =>
  HttpResponse.json({ code, message, requestId: requestId(), ...extra }, { status, ...(headers ? { headers } : {}) });

export interface FieldProblem {
  field: string;
  error: string;
}

/** 422 con la forma del servidor: `details.field` y `details.error` (el primero) y `details.fields` (todos). */
export const validationFail = (problems: readonly FieldProblem[]) =>
  fail(422, 'validation_failed', 'Verifica los campos ingresados en el formulario.', {
    details: { field: problems[0]?.field ?? '', error: problems[0]?.error ?? '', fields: problems },
  });

export const forbiddenFail = () => fail(403, 'forbidden', 'No tienes permisos suficientes para realizar esta acción.');
export const notFoundFail = () => fail(404, 'not_found', 'No encontramos lo que buscas.');
export const versionConflictFail = () => fail(409, 'version_conflict', 'La configuración cambió desde que la abriste. Vuelve a cargarla.');

export const accountOf = (request: Request): CpAccount | undefined => {
  const header = request.headers.get('authorization') ?? '';
  const id = header.startsWith(`Bearer ${ACCESS_PREFIX}`) ? header.slice(`Bearer ${ACCESS_PREFIX}`.length).split('.')[0] : undefined;
  return id ? findMockAccountById(id) : undefined;
};

export interface Guarded {
  account: CpAccount;
}

export const isGuarded = (value: Response | Guarded): value is Guarded => 'account' in value;

/** Escenarios, sesión y permiso comunes a toda operación de `/cp/*`; devuelve la respuesta de error o la cuenta. */
export const guard = async (request: Request, permission: CpPermission | 'session'): Promise<Response | Guarded> => {
  if (hasScenario('offline')) return HttpResponse.error();
  if (hasScenario('server-error')) return fail(500, 'internal_server_error', 'Ocurrió un error inesperado. Inténtalo de nuevo.');
  const account = accountOf(request);
  if (!account) return fail(401, 'unauthenticated', 'Sesión no válida o token expirado. Por favor inicia sesión nuevamente.');
  if (hasScenario('rate-limit')) {
    return fail(429, 'rate_limit_exceeded', 'Has realizado demasiadas solicitudes. Intenta de nuevo más tarde.', {}, { 'Retry-After': RETRY_AFTER_SECONDS });
  }
  if (hasScenario('slow')) await delay(SLOW_MS);
  if (permission !== 'session' && (hasScenario('forbidden') || !account.permissions.includes(permission))) return forbiddenFail();
  return { account };
};

/** `Idempotency-Key` obligatoria: sin ella (o con otro formato), 422 como el servidor. */
export const readKey = (request: Request): string | Response => {
  const key = request.headers.get('idempotency-key');
  return key !== null && KEY_PATTERN.test(key) ? key : validationFail([{ field: 'Idempotency-Key', error: 'Envía una clave única de 16 a 128 caracteres (letras, números, _ o -).' }]);
};

/** `If-Match` obligatoria: sin ella, 428 como el servidor; devuelve la versión pedida. */
export const readIfMatch = (request: Request): number | Response => {
  const header = request.headers.get('if-match');
  if (header === null || header.trim() === '') {
    return fail(428, 'precondition_required', 'Falta la versión que estás editando (If-Match). Vuelve a cargar e inténtalo otra vez.');
  }
  const match = header.trim().match(/^(?:W\/)?"?(\d{1,9})"?$/);
  return match?.[1] ? Number(match[1]) : fail(400, 'bad_request', 'La versión que estás editando no es válida.');
};

/** Motivo de 10 a 500 caracteres sin contar espacios de los extremos; si no, 422 con el campo. */
export const cleanReason = (value: unknown): string | Response => {
  const reason = typeof value === 'string' ? value.trim() : '';
  return reason.length >= REASON_MIN && reason.length <= REASON_MAX
    ? reason
    : validationFail([{ field: 'reason', error: `El motivo debe tener entre ${REASON_MIN} y ${REASON_MAX} caracteres.` }]);
};

/** Memoria de idempotencia: misma clave y mismos datos devuelven lo guardado; con otros datos, 409. */
const remembered = new Map<string, { fingerprint: string; status: number; body: unknown }>();
export const resetIdempotencyMemory = (): void => remembered.clear();

export interface Outcome {
  status: number;
  body: unknown;
}

const respond = (outcome: Outcome): Response =>
  outcome.body === null ? new HttpResponse(null, { status: outcome.status }) : HttpResponse.json(outcome.body, { status: outcome.status });

/**
 * Ejecuta `run` una sola vez por (cuenta, operación, clave). Repetir la clave con los mismos datos devuelve lo guardado;
 * con otros datos, 409. Solo se recuerdan los resultados correctos: un fallo (una `Response`) libera la clave.
 */
export const idempotent = (account: CpAccount, operation: string, key: string, fingerprint: string, run: () => Response | Outcome): Response => {
  const storeKey = `${account.id}:${operation}:${key}`;
  const previous = remembered.get(storeKey);
  if (previous) {
    return previous.fingerprint === fingerprint
      ? respond({ status: previous.status, body: previous.body })
      : fail(409, 'idempotency_key_reused', 'Esa clave ya se usó con otros datos.');
  }
  const result = run();
  if (result instanceof Response) return result;
  remembered.set(storeKey, { fingerprint, status: result.status, body: result.body });
  return respond(result);
};

export const jsonBody = async (request: Request): Promise<Record<string, unknown>> => {
  const body: unknown = await request.json().catch(() => null);
  return body !== null && typeof body === 'object' && !Array.isArray(body) ? Object.fromEntries(Object.entries(body)) : {};
};
