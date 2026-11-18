import { z } from 'zod';

/** `http(s)://host[:puerto]` y nada más: sin ruta, consulta, credenciales ni comodín. */
const isExactOrigin = (value: string): boolean => {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.origin === value && value !== 'null';
  } catch {
    return false;
  }
};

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
  // Claves EdDSA (Ed25519) en PEM; en variables de entorno los saltos de línea pueden venir como \n.
  JWT_PRIVATE_KEY: z.string().min(1),
  JWT_PUBLIC_KEY: z.string().min(1),
  JWT_ISSUER: z.string().min(1).default('salepilot'),
  // PROPUESTA (ajustable): acceso de 15 minutos y refresh de 30 días con rotación.
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  // Enlaces de los correos (restablecer contraseña) apuntan al panel.
  APP_BASE_URL: z.string().url().default('http://localhost:3000'),
  // Secreto para guardar los códigos de 6 dígitos con HMAC: un volcado de la base no los revela.
  CODE_HASH_SECRET: z.string().min(32),
  // `log` y `off` son solo de desarrollo y pruebas: producción exige Resend y Turnstile.
  MAIL_PROVIDER: z.enum(['log', 'resend']).default('log'),
  MAIL_FROM: z.string().min(3).default('SalePilot <no-reply@localhost>'),
  RESEND_API_KEY: z.string().min(1).optional(),
  CAPTCHA_PROVIDER: z.enum(['off', 'turnstile']).default('off'),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  // Versión de los términos que se registra al aceptarlos al crear la cuenta; el texto lo aporta la gente.
  TERMS_VERSION: z.string().min(1).default('1'),
  // PROPUESTA (ajustable): tope diario de correos con código; el plan gratuito de Resend admite 100 al día.
  OTP_DAILY_BUDGET: z.coerce.number().int().min(1).max(100_000).default(100),
  // Almacenamiento de archivos (imágenes). `local` guarda en disco y es solo de desarrollo y pruebas; en
  // producción irá un adaptador de S3 o R2 (aún no existe: la configuración rechaza `local` en producción).
  FILE_STORAGE_PROVIDER: z.enum(['local']).default('local'),
  FILE_LOCAL_DIR: z.string().min(1).default('.data/uploads'),
  // Dirección pública base de los archivos (el CDN, cuando lo haya). Sin valor y con `local`: este mismo API en `/media`.
  FILE_PUBLIC_BASE_URL: z.string().url().optional(),
  // Orígenes del panel que pueden llamar al API con credenciales (lista exacta separada por comas; sin `*`).
  // Vacío = no se emite ninguna cabecera CORS (mismo origen).
  CORS_ALLOWED_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    )
    .refine((origins) => origins.every(isExactOrigin), 'Cada origen debe ser http(s)://host[:puerto], sin ruta ni comodines.'),
  // `true` solo detrás de un proxy de confianza (Railway): la IP real sale de `X-Forwarded-For`.
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  // PROPUESTA (ajustable): tope diario de invitaciones (envíos y reenvíos) por negocio. Además cuentan,
  // junto con los códigos, en el tope global OTP_DAILY_BUDGET (el plan gratuito de Resend admite 100 al día).
  TEAM_INVITATIONS_DAILY_LIMIT: z.coerce.number().int().min(1).max(1000).default(20),
  // PROPUESTA (ajustable): vigencia de una invitación y espera mínima entre dos reenvíos.
  TEAM_INVITATION_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  TEAM_INVITATION_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(0).max(86_400).default(60),
}).superRefine((config, context) => {
  const need = (key: string, present: boolean): void => {
    if (!present) {
      context.addIssue({ code: 'custom', path: [key], message: 'Falta esta variable.' });
    }
  };
  if (config.MAIL_PROVIDER === 'resend') {
    need('RESEND_API_KEY', config.RESEND_API_KEY !== undefined);
  }
  if (config.CAPTCHA_PROVIDER === 'turnstile') {
    need('TURNSTILE_SECRET_KEY', config.TURNSTILE_SECRET_KEY !== undefined);
  }
  if (config.NODE_ENV === 'production') {
    // En producción un origen con credenciales debe viajar cifrado.
    need('CORS_ALLOWED_ORIGINS', config.CORS_ALLOWED_ORIGINS.every((origin) => origin.startsWith('https://')));
    // El disco de la instancia es efímero y no se comparte: sin adaptador de S3 o R2 no hay archivos duraderos.
    need('FILE_STORAGE_PROVIDER', config.FILE_STORAGE_PROVIDER !== 'local');
    need('MAIL_PROVIDER', config.MAIL_PROVIDER === 'resend');
    need('CAPTCHA_PROVIDER', config.CAPTCHA_PROVIDER === 'turnstile');
  }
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
