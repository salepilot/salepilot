import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  MONGODB_URI: z.string().min(1),
  MONGODB_DB_NAME: z.string().min(1),
  // Pool limitado: el plan M0 admite 500 conexiones en total (docs/backend/decisiones.md, fila 5).
  MONGODB_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(50).default(10),
  MONGODB_TIMEOUT_MS: z.coerce.number().int().min(500).max(60_000).default(5000),
});

export type AppConfig = z.infer<typeof envSchema>;

/** Error de arranque: lista solo los nombres de las variables con problema, nunca sus valores. */
export class ConfigError extends Error {
  readonly invalidKeys: readonly string[];

  constructor(invalidKeys: readonly string[]) {
    super(`Configuración inválida: revisa ${invalidKeys.join(', ')}`);
    this.name = 'ConfigError';
    this.invalidKeys = invalidKeys;
  }
}

export const loadConfig = (source: NodeJS.ProcessEnv): AppConfig => {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((issue) => issue.path.join('.'));
    throw new ConfigError([...new Set(keys)]);
  }
  return parsed.data;
};
