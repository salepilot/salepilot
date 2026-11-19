import { rateLimited } from '../errors.js';

/** Una regla: a lo sumo `limit` acciones de `scope` por `subject` en cada ventana de `windowSeconds`. */
export interface RateLimitRule {
  /** Nombre de la acción limitada (por ejemplo `store-create`). Separa los contadores entre acciones. */
  scope: string;
  limit: number;
  windowSeconds: number;
}

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/**
 * Limitador común de peticiones. El adaptador decide cómo contar y qué guarda; nunca debe guardar el `subject` en claro
 * (suele ser una IP): solo un resumen irreversible, con vencimiento automático.
 */
export interface RateLimiter {
  /** Cuenta una acción y dice si cabe en la regla. Una acción rechazada también cuenta. */
  hit(rule: RateLimitRule, subject: string): Promise<RateLimitResult>;
}

/** Cuenta la acción y responde 429 con `Retry-After` si la regla se agotó. */
export const enforceRateLimit = async (limiter: RateLimiter, rule: RateLimitRule, subject: string): Promise<void> => {
  const result = await limiter.hit(rule, subject);
  if (!result.allowed) {
    throw rateLimited(result.retryAfterSeconds);
  }
};
