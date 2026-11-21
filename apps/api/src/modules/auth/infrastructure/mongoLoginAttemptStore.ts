import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { Collection, Db } from 'mongodb';
import { newId } from '../../../shared/ids.js';
import { LOGIN_POLICY } from '../domain/loginPolicy.js';
import type { LoginAttemptStore } from '../application/ports.js';

interface LoginAttemptDoc {
  _id: string;
  /** Correo normalizado; existe o no: no se distingue. Identidad global, no pertenece a un negocio. */
  email: string;
  at: Date;
}

const COLLECTION = 'login_attempts';

export const ensureLoginAttemptIndexes = async (db: Db): Promise<void> => {
  const attempts = globalCollection(db, COLLECTION);
  await attempts.createIndex({ email: 1, at: 1 });
  // Mongo borra el fallo cuando sale de la ventana; no depende de ningún trabajo. No guarda IP ni contraseña.
  await attempts.createIndex({ at: 1 }, { expireAfterSeconds: LOGIN_POLICY.windowMinutes * 60 });
};

export const createMongoLoginAttemptStore = (db: Db): LoginAttemptStore => {
  const attempts: Collection<LoginAttemptDoc> = globalCollection(db, COLLECTION);
  return {
    failuresSince: async (email, since) =>
      (await attempts.find({ email, at: { $gte: since } }).sort({ at: 1 }).toArray()).map((doc) => doc.at),

    recordFailure: async (email, at) => {
      await attempts.insertOne({ _id: newId('lga'), email, at });
    },

    clear: async (email) => {
      await attempts.deleteMany({ email });
    },
  };
};
