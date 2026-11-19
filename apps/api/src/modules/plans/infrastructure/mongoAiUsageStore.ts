import type { Collection, Db } from 'mongodb';
import { aiPeriodOf } from '../domain/aiPeriod.js';

const AI_USAGE = 'ai_usage';
/** Un mes de uso se conserva un año más para consulta; luego caduca solo. */
const RETENTION_SECONDS = 400 * 24 * 60 * 60;

interface AiUsageDoc {
  _id: string;
  tenantId: string;
  period: string;
  tokens: number;
  updatedAt: Date;
  expiresAt: Date;
}

export interface AiUsageStore {
  /** Tokens que el negocio ha gastado en el mes de `now`. */
  used(tenantId: string, now: Date): Promise<number>;
  /** Suma el consumo del mes. Idempotente no: cada llamada es un gasto distinto. */
  add(tenantId: string, tokens: number, now: Date): Promise<void>;
}

export const ensureAiUsageIndexes = async (db: Db): Promise<void> => {
  await db.collection(AI_USAGE).createIndex({ tenantId: 1, period: 1 }, { unique: true });
  // Excepción documentada: el índice TTL no empieza por `tenantId` (MongoDB exige un solo campo de fecha).
  await db.collection(AI_USAGE).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

export const createMongoAiUsageStore = (db: Db): AiUsageStore => {
  const usage: Collection<AiUsageDoc> = db.collection(AI_USAGE);
  return {
    used: async (tenantId, now) => (await usage.findOne({ tenantId, period: aiPeriodOf(now) }))?.tokens ?? 0,
    add: async (tenantId, tokens, now) => {
      const amount = Math.max(0, Math.floor(tokens));
      if (amount === 0) return;
      const period = aiPeriodOf(now);
      await usage.updateOne(
        { tenantId, period },
        {
          $inc: { tokens: amount },
          $set: { updatedAt: now },
          $setOnInsert: { _id: `${tenantId}:${period}`, expiresAt: new Date(now.getTime() + RETENTION_SECONDS * 1000) },
        },
        { upsert: true },
      );
    },
  };
};
