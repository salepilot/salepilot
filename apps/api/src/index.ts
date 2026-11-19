import { composeApp } from './compose.js';
import { ConfigError, loadConfig } from './config/env.js';
import { connectMongo } from './infrastructure/mongo/client.js';

const main = async (): Promise<void> => {
  const config = loadConfig(process.env);
  const mongo = await connectMongo(config);
  const app = await composeApp(config, mongo);

  const shutdown = async (): Promise<void> => {
    await app.close();
    await mongo.close();
  };
  process.once('SIGTERM', () => void shutdown());
  process.once('SIGINT', () => void shutdown());

  await app.listen({ host: config.HOST, port: config.PORT });
};

main().catch((error: unknown) => {
  const message = error instanceof ConfigError ? error.message : 'No se pudo iniciar el servidor.';
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
