import { ConfigError, loadConfig } from './config/env.js';
import { loadContract } from './http/contract/loader.js';
import { createRouteKit } from './http/contract/routeKit.js';
import { buildServer } from './http/server.js';
import { connectMongo } from './infrastructure/mongo/client.js';
import { createAuthRoutes } from './modules/auth/http/routes.js';
import {
  createAccessTokenService,
  createPasswordHasher,
  createRefreshTokenFactory,
} from './modules/auth/infrastructure/crypto.js';
import { createMongoAuthStore, ensureAuthIndexes } from './modules/auth/infrastructure/mongoAuthStore.js';

const main = async (): Promise<void> => {
  const config = loadConfig(process.env);
  const mongo = await connectMongo(config);
  await ensureAuthIndexes(mongo.db);

  const accessTokens = await createAccessTokenService({
    privateKeyPem: config.JWT_PRIVATE_KEY,
    publicKeyPem: config.JWT_PUBLIC_KEY,
    issuer: config.JWT_ISSUER,
    ttlSeconds: config.ACCESS_TOKEN_TTL_SECONDS,
  });

  const authRoutes = createAuthRoutes(
    {
      store: createMongoAuthStore(mongo.db),
      accessTokens,
      refreshTokens: createRefreshTokenFactory(),
      hasher: await createPasswordHasher(),
      clock: { now: () => new Date() },
      policy: { refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS },
    },
    { cookieSecure: config.COOKIE_SECURE },
  );

  const kit = createRouteKit(loadContract(), accessTokens);
  const app = buildServer({ config, isReady: mongo.ping, contract: { kit, modules: [authRoutes] } });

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
