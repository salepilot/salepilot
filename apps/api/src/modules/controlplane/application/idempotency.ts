import { createHash } from 'node:crypto';
import { AppError, idempotencyKeyReused, validationFailed } from '../../../shared/errors.js';
import type { Clock } from '../../../shared/clock.js';
import { CP_POLICY, IDEMPOTENCY_KEY_PATTERN } from '../domain/policy.js';
import type { IdempotencyStore } from './ports.js';

export interface IdempotencyDeps {
  idempotency: IdempotencyStore;
  clock: Clock;
}

/** Lee y valida la cabecera `Idempotency-Key`; sin ella o con otro formato, 422. */
export const requireIdempotencyKey = (header: string | string[] | undefined): string => {
  const value = Array.isArray(header) ? header[0] : header;
  if (value === undefined || !IDEMPOTENCY_KEY_PATTERN.test(value)) {
    throw validationFailed([{ field: 'Idempotency-Key', error: 'Envía una clave única de 16 a 128 caracteres (letras, números, _ o -).' }]);
  }
  return value;
};

const hashOf = (operation: string, payload: unknown): string =>
  createHash('sha256').update(JSON.stringify([operation, payload])).digest('hex');

export interface IdempotentResult {
  statusCode: number;
  body: unknown;
}

/**
 * Ejecuta `run` una sola vez por (cuenta, operación, clave). Repetir la clave con los mismos datos devuelve el resultado
 * guardado sin repetir el efecto; con otros datos, 409. Si `run` falla, la clave se libera para poder reintentar.
 * El resultado guardado no debe contener secretos (los tokens no pasan por aquí): si `run` devuelve uno (códigos de
 * recuperación), `persist` indica qué se guarda en su lugar y una repetición recibe eso, nunca el secreto.
 */
export const runIdempotent = async (
  deps: IdempotencyDeps,
  scope: { accountId: string; operation: string; key: string; payload: unknown },
  run: () => Promise<IdempotentResult>,
  persist: (result: IdempotentResult) => IdempotentResult = (result) => result,
): Promise<IdempotentResult> => {
  const storeKey = `${scope.accountId}:${scope.operation}:${scope.key}`;
  const now = deps.clock.now();
  const expiresAt = new Date(now.getTime() + CP_POLICY.idempotencyTtlHours * 3_600_000);
  const begin = await deps.idempotency.begin(storeKey, hashOf(scope.operation, scope.payload), now, expiresAt);
  if (begin.state === 'mismatch') {
    throw idempotencyKeyReused();
  }
  if (begin.state === 'in_progress') {
    throw new AppError(409, 'request_in_progress', 'Esa solicitud sigue en curso. Espera un momento y consulta el resultado.');
  }
  if (begin.state === 'done') {
    // El cuerpo se guardó tal como lo produjo `run`; se devuelve igual.
    return { statusCode: begin.statusCode, body: begin.body };
  }
  try {
    const result = await run();
    const stored = persist(result);
    await deps.idempotency.complete(storeKey, stored.statusCode, stored.body);
    return result;
  } catch (error) {
    await deps.idempotency.release(storeKey);
    throw error;
  }
};
