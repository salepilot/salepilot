import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z
    .string()
    .optional()
    .transform((val) => (val && val.trim() ? val : '/api/v1')),
  VITE_API_MOCKING: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') {
        const trimmed = val.trim().toLowerCase();
        if (trimmed === 'false' || trimmed === '0') return false;
        if (trimmed === 'true' || trimmed === '1') return true;
      }
      return true;
    }),
  VITE_APP_ENV: z
    .string()
    .optional()
    .transform((val) => {
      if (val && ['development', 'test', 'staging', 'production'].includes(val.trim().toLowerCase())) {
        return val.trim().toLowerCase() as 'development' | 'test' | 'staging' | 'production';
      }
      return 'development';
    }),
  VITE_TRIAL_DAYS: z
    .string()
    .optional()
    .transform((val) => (val && val.trim() ? val : '14')),
});

const parseEnv = () => {
  const rawEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const result = envSchema.safeParse(rawEnv);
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
