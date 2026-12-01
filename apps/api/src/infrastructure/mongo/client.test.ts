import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../../config/env.js';
import { connectMongo } from './client.js';

describe('connectMongo (Mongo en memoria)', { timeout: 120_000 }, () => {
  let server: MongoMemoryServer;

  beforeAll(async () => {
    server = await MongoMemoryServer.create();
  });

  afterAll(async () => {
    await server.stop();
  });

  const configFor = () =>
    loadConfig({ NODE_ENV: 'test', MONGODB_URI: server.getUri(),
      MONGODB_DB_NAME: 'salepilot_test',
      MONGODB_TIMEOUT_MS: '1000',
      JWT_PRIVATE_KEY: 'x',
      JWT_PUBLIC_KEY: 'x',
      CODE_HASH_SECRET: 'x'.repeat(32),
    });

  it('conecta y responde al ping', async () => {
    const mongo = await connectMongo(configFor());
    expect(await mongo.ping()).toBe(true);
    expect(mongo.db.databaseName).toBe('salepilot_test');
    await mongo.close();
  });

  it('el ping devuelve false, sin lanzar, cuando la conexión se cerró', async () => {
    const mongo = await connectMongo(configFor());
    await mongo.close();
    expect(await mongo.ping()).toBe(false);
  });

  it('falla con un error claro si el servidor no existe', async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:1',
      MONGODB_DB_NAME: 'salepilot_test',
      MONGODB_TIMEOUT_MS: '500',
      JWT_PRIVATE_KEY: 'x',
      JWT_PUBLIC_KEY: 'x',
      CODE_HASH_SECRET: 'x'.repeat(32),
    });
    await expect(connectMongo(config)).rejects.toThrow();
  });
});
