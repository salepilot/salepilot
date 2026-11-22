import { delay, HttpResponse, type JsonBodyType } from 'msw';
import type { CpPermission } from '@salepilot/auth-rbac';
import type { CpAccount } from '@/shared/api';
import { findMockAccountById } from './accounts';
import { hasScenario } from './scenarios';

/** Piezas comunes de los mocks de `/cp/*` (flags, usuarios, auditoría, sandbox): escenarios, sesión, permiso y validaciones. */
const ACCESS_PREFIX = 'mock.';
const SLOW_MS = 2_500;
const RETRY_AFTER_SECONDS = '30';
export const REASON_MIN = 10;
export const REASON_MAX = 500;
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

const requestId = (): string => `req_mock_${Math.random().toString(36).slice(2, 9)}`;

export const fail = (status: number, code: string, message: string, extra: Record<string, unknown> = {}, headers?: Record<string, string>) =>
  HttpResponse.json({ code, message, requestId: requestId(), ...extra }, { status, ...(headers ? { headers } : {}) });

export const validationFailed = (details: { field: string; error: string }[]) => fail(422, 'validation_failed', 'Verifica los campos ingresados.', { details });

export const accountOf = (request: Request): CpAccount | undefined => {
  const header = request.headers.get('authorization') ?? '';
  const id = header.startsWith(`Bearer ${ACCESS_PREFIX}`) ? header.slice(`Bearer ${ACCESS_PREFIX}`.length).split('.')[0] : undefined;
  return id ? findMockAccountById(id) : undefined;
};

/** Escenarios globales + sesión + permiso. Devuelve la respuesta de error o la cuenta. */
export const guard = async (request: Request, permission: CpPermission): Promise<Response | CpAccount> => {
  if (hasScenario('offline')) return HttpResponse.error();
  if (hasScenario('server-error')) return fail(500, 'internal_error', 'Error simulado.');
  const account = accountOf(request);
  if (!account) return fail(401, 'unauthenticated', 'Sesión inválida.');
  if (hasScenario('rate-limit')) return fail(429, 'rate_limited', 'Demasiadas solicitudes.', {}, { 'Retry-After': RETRY_AFTER_SECONDS });
  if (hasScenario('slow')) await delay(SLOW_MS);
  if (hasScenario('forbidden') || !account.permissions.includes(permission)) return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
  return account;
};

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** `null` si la clave de idempotencia es válida; si no, la respuesta 422. */
export const idempotencyProblem = (request: Request): Response | null => {
  const key = request.headers.get('idempotency-key');
  return key !== null && KEY_PATTERN.test(key)
    ? null
    : validationFailed([{ field: 'Idempotency-Key', error: 'Envía una clave única de 16 a 128 caracteres.' }]);
};

export const reasonProblems = (body: Record<string, unknown>): { field: string; error: string }[] => {
  const reason = typeof body['reason'] === 'string' ? body['reason'].trim() : '';
  return reason.length < REASON_MIN || reason.length > REASON_MAX ? [{ field: 'reason', error: `El motivo debe tener entre ${REASON_MIN} y ${REASON_MAX} caracteres.` }] : [];
};

/** Repetir una clave con los mismos datos devuelve lo mismo; con otros datos, 409 (como el servidor). */
export const createReplayStore = <T extends JsonBodyType>() => {
  const remembered = new Map<string, { fingerprint: string; body: T }>();
  return {
    clear: (): void => remembered.clear(),
    replay: (storeKey: string, fingerprint: string): Response | null => {
      const previous = remembered.get(storeKey);
      if (!previous) return null;
      return previous.fingerprint === fingerprint ? HttpResponse.json(previous.body) : fail(409, 'idempotency_key_reused', 'Esa clave ya se usó con otros datos.');
    },
    remember: (storeKey: string, fingerprint: string, body: T): void => {
      remembered.set(storeKey, { fingerprint, body });
    },
  };
};
