import { MongoClient, type Db } from 'mongodb';
import type { AppConfig } from '../../config/env.js';

export interface MongoConnection {
  readonly db: Db;
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

/** Un único MongoClient por proceso, con pool limitado y tiempos de espera cortos. */
export const connectMongo = async (config: AppConfig): Promise<MongoConnection> => {
  const client = new MongoClient(config.MONGODB_URI, {
    maxPoolSize: config.MONGODB_MAX_POOL_SIZE,
    serverSelectionTimeoutMS: config.MONGODB_TIMEOUT_MS,
    connectTimeoutMS: config.MONGODB_TIMEOUT_MS,
  });
  await client.connect();
  const db = client.db(config.MONGODB_DB_NAME);

  return {
    db,
    ping: async () => {
      try {
        await db.command({ ping: 1 });
        return true;
      } catch {
        return false;
      }
    },
    close: () => client.close(),
  };
};
