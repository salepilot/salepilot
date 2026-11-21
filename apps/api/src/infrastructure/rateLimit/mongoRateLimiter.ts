import { globalCollection } from '../mongo/tenantCollection.js';
import { createHmac } from 'node:crypto';
import { MongoServerError, type Collection, type Db } from 'mongodb';
import type { RateLimiter } from '../../shared/rateLimit/rateLimiter.js';

/** Un contador por acción, sujeto y ventana. El sujeto (una IP) no se guarda: solo su HMAC. */
interface RateLimitDoc {
  _id: string;
  count: number;
  expiresAt: Date;
}

const COLLECTION = 'rate_limits';
const DUPLICATE_KEY = 11000;
/** Mongo borra los vencidos cada ~60 s; este margen evita borrar un contador que aún se está leyendo. */
const EXPIRY_MARGIN_MS = 60_000;

/**
 * Excepción documentada a «todo índice empieza por tenantId»: los contadores no son datos de un negocio. Mongo borra cada
 * contador solo, al terminar su ventana; no depende de ningún trabajo.
 */
export const ensureRateLimitIndexes = async (db: Db): Promise<void> => {
  await globalCollection(db, COLLECTION).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

export interface MongoRateLimiterDeps {
  db: Db;
  clock: { now(): Date };
  /** Secreto del HMAC: sin él, un volcado de la base no se puede cruzar con una lista de IP. */
  secret: string;
}

/**
 * Ventana fija con contador atómico (`$inc` con upsert): una sola escritura por acción y un solo documento por sujeto y
 * ventana, así que cuesta poco en el plan gratuito. Admite hasta el doble del límite en el cambio de ventana.
 */
export const createMongoRateLimiter = ({ db, clock, secret }: MongoRateLimiterDeps): RateLimiter => {
  const counters: Collection<RateLimitDoc> = globalCollection(db, COLLECTION);

  const increment = async (id: string, expiresAt: Date): Promise<number> => {
    const doc = await counters.findOneAndUpdate(
      { _id: id },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true, returnDocument: 'after' },
    );
    return doc?.count ?? 1;
  };

  return {
    hit: async (rule, subject) => {
      const now = clock.now().getTime();
      const windowMs = rule.windowSeconds * 1000;
      const windowIndex = Math.floor(now / windowMs);
      const windowEnd = (windowIndex + 1) * windowMs;
      const digest = createHmac('sha256', secret).update(`${rule.scope}:${subject}`).digest('hex');
      const id = `${rule.scope}:${digest}:${windowIndex}`;
      const expiresAt = new Date(windowEnd + EXPIRY_MARGIN_MS);

      let count: number;
      try {
        count = await increment(id, expiresAt);
      } catch (error) {
        // Dos primeras peticiones a la vez pueden chocar al crear el contador: la segunda ya lo encuentra.
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          count = await increment(id, expiresAt);
        } else {
          throw error;
        }
      }
      return count <= rule.limit
        ? { allowed: true }
        : { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((windowEnd - now) / 1000)) };
    },
  };
};
