import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().default('/api/v1'),
  VITE_API_MOCKING: z
    .enum(['true', 'false'])
    .default('true')
    .transform((val) => val === 'true'),
  VITE_APP_ENV: z
    .enum(['development', 'test', 'staging', 'production'])
    .default('development'),
  /** Clave pública de Cloudflare Turnstile (la secreta vive solo en el backend). */
  VITE_TURNSTILE_SITE_KEY: z.string().optional(),
  VITE_TRIAL_DAYS: z.string().optional().default('14'),
  /** Muestra «Continuar con Google» solo si el backend ya tiene el proveedor configurado. */
  VITE_AUTH_GOOGLE_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((val) => val === 'true'),
});

const parseEnv = () => {
  const result = envSchema.safeParse(import.meta.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `[Env Validation Error] Las variables de entorno son inválidas:\n${issues}\n` +
      `Verifica tu archivo .env o .env.example.`
    );
  }
  return result.data;
};

export const env = parseEnv();
export type EnvConfig = z.infer<typeof envSchema>;

/** Los mocks (MSW) se activan según la configuración de entorno (VITE_API_MOCKING). */
export const isMockingEnabled: boolean = env.VITE_API_MOCKING;
