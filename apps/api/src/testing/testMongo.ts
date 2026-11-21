import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';

/**
 * Servidor de MongoDB de las pruebas. Con `TEST_MONGODB_URI` (en `vitest.config.ts` sale de `.env` si hay `MONGODB_URI`)
 * usan ese servidor; sin ella, un Mongo en memoria. Cada prueba trabaja en su propia base, con nombre único, y la borra
 * al terminar: nunca toca otras bases del servidor.
 */
export interface TestMongo {
  readonly uri: string;
  readonly external: boolean;
  dropDatabase(name: string): Promise<void>;
  stop(): Promise<void>;
}

export const startTestMongo = async (): Promise<TestMongo> => {
  const externalUri = process.env['TEST_MONGODB_URI'];
  if (externalUri) {
    return {
      uri: externalUri,
      external: true,
      dropDatabase: async (name) => {
        const client = await MongoClient.connect(externalUri);
        try {
          await client.db(name).dropDatabase();
        } finally {
          await client.close();
        }
      },
      stop: async () => undefined,
    };
  }
  const server = await MongoMemoryServer.create();
  return { uri: server.getUri(), external: false, dropDatabase: async () => undefined, stop: () => server.stop().then(() => undefined) };
};
