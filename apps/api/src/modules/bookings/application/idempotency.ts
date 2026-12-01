import { idempotencyKeyReused, validationFailed } from '../../../shared/errors.js';
import type { BookingDeps, IdempotencyScope } from './ports.js';

const KEY_MAX = 200;

/** JSON con las claves ordenadas: el mismo contenido da el mismo resumen aunque cambie el orden. */
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? 'null';
  return `{${Object.entries(value)
    .filter(([, entry]) => entry !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonical(entry)}`)
    .join(',')}}`;
};

export interface Attempt {
  /** Resultado ya creado con esta clave, o `null` si es la primera vez. */
  previous: string[] | null;
  remember(resultIds: string[]): Promise<void>;
}

/**
 * Idempotencia de las creaciones. Se llama dentro del candado de la agenda, así dos peticiones con la misma clave no
 * crean dos veces. Reusar una clave con otro contenido es 409 `idempotency_key_reused`.
 */
export const beginAttempt = async (
  deps: BookingDeps,
  tenantId: string,
  scope: IdempotencyScope,
  key: string | undefined,
  request: unknown,
): Promise<Attempt> => {
  if (!key || key.length > KEY_MAX) throw validationFailed([{ field: 'Idempotency-Key', error: 'Envía una clave de idempotencia válida.' }]);
  const keyHash = deps.access.digest(key);
  const requestHash = deps.access.digest(canonical(request));
  const stored = await deps.store.findIdempotent(tenantId, scope, keyHash);
  if (stored && stored.requestHash !== requestHash) throw idempotencyKeyReused();
  return {
    previous: stored?.resultIds ?? null,
    remember: (resultIds) =>
      deps.store.saveIdempotent({ tenantId, scope, keyHash, requestHash, resultIds, createdAt: deps.clock.now() }),
  };
};
