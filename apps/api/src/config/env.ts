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

/** El origen debe ser el dominio del RP ID o un subdominio suyo (regla de WebAuthn). */
const originMatchesRpId = (origin: string, rpId: string): boolean => {
  try {
    const host = new URL(origin).hostname;
    return host === rpId || host.endsWith(`.${rpId}`);
  } catch {
    return false;
  }
};

const isKeyOf32Bytes =(value: string): boolean => Buffer.from(value, 'base64').length === 32;

/** `id:base64,id2:base64` → pares; `null` si alguno no es válido o repite el id de la llave vigente. */
export const parsePreviousKeys = (raw: string, currentId: string): Array<[string, string]> | null => {
  const entries = raw.split(',').map((entry) => entry.trim()).filter((entry) => entry.length > 0);
  const pairs: Array<[string, string]> = [];
  for (const entry of entries) {
    const separator = entry.indexOf(':');
    const id = entry.slice(0, separator);
    const key = entry.slice(separator + 1);
    if (separator < 1 || !/^[A-Za-z0-9_-]{1,32}$/.test(id) || id === currentId || !isKeyOf32Bytes(key)) {
      return null;
    }
    pairs.push([id, key]);
  }
  return pairs;
};

const envSchema = z.object({
  // Sin valor por omisión: arrancar en «development» sin querer apaga el captcha y escribe los códigos en el registro.
  NODE_ENV: z.enum(['development', 'test', 'production']),
  // Entorno que muestra el Control Plane en la salud del sandbox. Sin valor: `production` si NODE_ENV lo es, y `sandbox` en otro caso.
  // Un despliegue de preproducción usa NODE_ENV=production con APP_ENVIRONMENT=staging.
  APP_ENVIRONMENT: z.enum(['production', 'staging', 'sandbox']).optional(),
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
  // Control Plane (superadministración). PROPUESTA (ajustable): sesiones cortas porque es el plano más privilegiado:
  // acceso de 10 minutos y sesión de 8 horas como máximo (la renovación no la alarga).
  CP_ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(1800).default(600),
  CP_REFRESH_TTL_HOURS: z.coerce.number().int().min(1).max(24).default(8),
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
  FILE_STORAGE_PROVIDER: z.enum(['local', 'r2']).default('local'),
  FILE_LOCAL_DIR: z.string().min(1).default('.data/uploads'),
  // Dirección pública base de los archivos (el CDN, cuando lo haya). Sin valor y con `local`: este mismo API en `/media`.
  FILE_PUBLIC_BASE_URL: z.string().url().optional(),
  // PROPUESTA (ajustable): un archivo sin referencias se borra tras estas horas (da tiempo a guardar el formulario).
  FILE_ORPHAN_GRACE_HOURS: z.coerce.number().int().min(1).max(720).default(24),
  // Cloudflare R2 (compatible con S3). Con `R2_ENDPOINT` se puede apuntar a otro S3 o a un servidor simulado;
  // sin él, la dirección sale de `R2_ACCOUNT_ID`.
  R2_ACCOUNT_ID: z.string().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET: z.string().min(1).optional(),
  // Bucket privado y separado para el RUT y los adjuntos de clientes (sin CDN ni dirección pública). Sin valor se usa `R2_BUCKET`
  // (válido en pruebas; en producción conviene separarlo: una regla pública del bucket de imágenes nunca expone datos de personas).
  R2_PRIVATE_BUCKET: z.string().min(1).optional(),
  R2_ENDPOINT: z.string().url().optional(),
  // Llave maestra del cifrado por campo: 32 bytes en base64 (`openssl rand -base64 32`). Perderla o cambiarla deja
  // ilegibles los secretos guardados. Para rotarla: pasar la actual a `ENCRYPTION_PREVIOUS_KEYS` y poner una nueva.
  ENCRYPTION_MASTER_KEY: z.string().min(1).optional(),
  ENCRYPTION_KEY_ID: z.string().regex(/^[A-Za-z0-9_-]{1,32}$/).default('k1'),
  // Llaves anteriores que aún se necesitan para leer: `id:base64,id2:base64`.
  ENCRYPTION_PREVIOUS_KEYS: z.string().default(''),
  // Secreto del cron de Railway para `POST /internal/jobs/:name` (Authorization: Bearer). Sin valor, los trabajos
  // internos quedan desactivados.
  JOBS_SECRET: z.string().min(32).optional(),
  // Integraciones: direcciones base (para apuntar a un sandbox o a un servidor simulado) y política de red.
  RESEND_BASE_URL: z.string().url().default('https://api.resend.com'),
  TURNSTILE_VERIFY_URL: z.string().url().default('https://challenges.cloudflare.com/turnstile/v0/siteverify'),
  UPSTREAM_TIMEOUT_MS: z.coerce.number().int().min(500).max(60_000).default(10_000),
  UPSTREAM_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  // Wompi (pagos de la tienda de cada negocio; las llaves son de cada negocio y viven cifradas en la base, no aquí). Las
  // direcciones permiten apuntar a un servidor simulado. Implementada, sin validar contra el proveedor.
  WOMPI_SANDBOX_API_URL: z.string().url().default('https://sandbox.wompi.co/v1'),
  WOMPI_LIVE_API_URL: z.string().url().default('https://production.wompi.co/v1'),
  WOMPI_CHECKOUT_URL: z.string().url().default('https://checkout.wompi.co/p/'),
  // Antes de marcar un pedido pagado o reembolsado se consulta la transacción en Wompi y debe coincidir con el evento. Apagarlo
  // solo si esa consulta resultara incompatible al validar con una cuenta real: es una defensa, no un requisito de Wompi.
  WOMPI_CONFIRM_TRANSACTIONS: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  // Suscripciones de SalePilot: la cuenta de Wompi de la PLATAFORMA (no la de cada negocio). Las tres variables van juntas o ninguna;
  // sin ellas contratar, renovar y subir de plan responden 503 y nada se simula. Modo (sandbox o producción) por el prefijo de la
  // llave pública. El secreto de eventos firma el webhook `/webhooks/suscripciones`; el de integridad firma el enlace de cobro.
  WOMPI_PLATFORM_PUBLIC_KEY: z.string().regex(/^pub_(test|prod)_\S+$/).optional(),
  WOMPI_PLATFORM_INTEGRITY_SECRET: z.string().min(8).optional(),
  WOMPI_PLATFORM_EVENTS_SECRET: z.string().min(8).optional(),
  // Meta (WhatsApp Business, Instagram y Messenger) en una sola app. Sin `META_APP_ID` y `META_APP_SECRET` la conexión de
  // canales responde 502 `provider_error` y el webhook rechaza todo (no hay con qué verificar la firma). El App Secret firma los
  // eventos (X-Hub-Signature-256) y cambia el código de autorización por un token; `META_VERIFY_TOKEN` responde el desafío GET del
  // webhook. Las direcciones permiten apuntar a un servidor simulado. Implementada, sin validar contra el proveedor.
  META_APP_ID: z.string().min(1).optional(),
  META_APP_SECRET: z.string().min(1).optional(),
  META_VERIFY_TOKEN: z.string().min(16).optional(),
  META_OAUTH_URL: z.string().url().default('https://www.facebook.com/v21.0/dialog/oauth'),
  META_GRAPH_URL: z.string().url().default('https://graph.facebook.com/v21.0'),
  // Dirección de retorno registrada en la app de Meta. Sin valor: `API_PUBLIC_URL` + `/api/v1/channels/connect/callback`.
  META_REDIRECT_URI: z.string().url().optional(),
  // Modelo de lenguaje del bot (decisión 15: Gemini Flash; el modelo es configuración). Sin `GEMINI_API_KEY` el bot no responde: las
  // conversaciones pasan a una persona y el simulador responde 502 `provider_error`; nunca se simula la IA. La dirección permite
  // apuntar a un servidor simulado. Implementada, sin validar contra el proveedor.
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_BASE_URL: z.string().url().default('https://generativelanguage.googleapis.com/v1beta'),
  GEMINI_MODEL: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/).default('gemini-3.5-flash-lite'),
  // PROPUESTA (ajustable): una llamada al modelo espera 20 s como máximo, reintenta una vez y limita su salida.
  LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60_000).default(20_000),
  LLM_RETRIES: z.coerce.number().int().min(0).max(2).default(1),
  LLM_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(128).max(4096).default(1024),
  // Integraciones del negocio (B17): facturación y transportadoras. Las credenciales son de cada negocio (cifradas en la base); aquí solo van
  // las direcciones del proveedor y el identificador de aliado de SalePilot. Implementadas, sin validar contra el proveedor.
  /** Timbrado electrónico de facturas (Alegra y Siigo). Apagado por omisión: crea borradores hasta validar el mapeo fiscal. */
  INVOICE_STAMPING_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  ALEGRA_API_URL: z.string().url().default('https://api.alegra.com/api/v1'),
  SIIGO_API_URL: z.string().url().default('https://api.siigo.com'),
  // `Partner-Id` de Siigo: nombre de la aplicación integrada (3 a 100 caracteres alfanuméricos, sin espacios), único para todos los negocios.
  // Sin él, conectar o emitir con Siigo responde 502 `provider_error`.
  SIIGO_PARTNER_ID: z.string().regex(/^[A-Za-z0-9]{3,100}$/).optional(),
  // Transportadoras: no hay documentación oficial pública. Cada una se conecta por la dirección de su adaptador (el protocolo genérico
  // de SalePilot, hasta tener el manual de cada transportadora). Sin dirección, la transportadora responde 502 `provider_error`.
  SERVIENTREGA_API_URL: z.string().url().optional(),
  COORDINADORA_API_URL: z.string().url().optional(),
  INTERRAPIDISIMO_API_URL: z.string().url().optional(),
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
  // Proxies de confianza delante del API (Railway: 1). La IP real sale de `X-Forwarded-For`, contando desde el final: así
  // quien llama no puede inventarse la suya. `true` equivale a 1; `false` o 0, ninguno.
  // PROPUESTA (ajustable): vida máxima de cada conexión de eventos del panel. Un proxy con límite de duración (Netlify corta a ~26 s)
  // exige un valor menor: el servidor cierra limpio y el panel reabre con Last-Event-ID sin avisar de corte.
  PANEL_EVENTS_MAX_STREAM_SECONDS: z.coerce.number().int().min(10).max(900).default(900),
  // PROPUESTA (ajustable): lo mismo para el flujo del asistente de la tienda (`/store/assistant/conversations/{id}/events`).
  ASSISTANT_EVENTS_MAX_STREAM_SECONDS: z.coerce.number().int().min(10).max(900).default(900),
  TRUST_PROXY: z
    .string()
    .regex(/^(true|false|\d)$/)
    .default('false')
    .transform((value) => (value === 'true' ? 1 : value === 'false' || value === '0' ? false : Number(value))),
  // Dirección pública de este API (sin barra final): la ven las pasarelas en los webhooks por negocio.
  API_PUBLIC_URL: z.string().url().optional(),
  // Tiendas públicas: cada negocio vive en `<slug>.<STORE_PUBLIC_DOMAIN>`. En local, `<slug>.<STORE_LOCAL_DOMAIN>`
  // (por ejemplo `modas.localhost`). El host de la petición decide el negocio, nunca el cuerpo.
  STORE_PUBLIC_DOMAIN: z.string().regex(/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i).optional(),
  STORE_LOCAL_DOMAIN: z.string().regex(/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i).default('localhost'),
  // Google OAuth 2.0 / OpenID Connect. Las tres primeras son obligatorias en producción; sin ellas, en desarrollo,
  // las rutas de Google responden 502 `AUTH_PROVIDER_ERROR`. Las direcciones permiten apuntar a un servidor simulado.
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  // Dirección del callback del API, registrada en Google: `https://<api>/api/v1/auth/google/callback`.
  GOOGLE_REDIRECT_URI: z.string().url().optional(),
  GOOGLE_AUTH_URL: z.string().url().default('https://accounts.google.com/o/oauth2/v2/auth'),
  GOOGLE_TOKEN_URL: z.string().url().default('https://oauth2.googleapis.com/token'),
  GOOGLE_JWKS_URL: z.string().url().default('https://www.googleapis.com/oauth2/v3/certs'),
  GOOGLE_ISSUER: z.string().url().default('https://accounts.google.com'),
  // PROPUESTA (ajustable): tope de la caché de las llaves públicas de Google (también respeta su Cache-Control).
  GOOGLE_JWKS_CACHE_SECONDS: z.coerce.number().int().min(60).max(86_400).default(3600),
  // Passkeys (WebAuthn). `WEBAUTHN_RP_ID` es el dominio (sin esquema ni puerto) y cada origen debe ser ese dominio o
  // un subdominio. Sin valores, en desarrollo: `localhost` y el origen de `APP_BASE_URL`. Producción los exige.
  WEBAUTHN_RP_ID: z.string().min(1).optional(),
  WEBAUTHN_RP_NAME: z.string().min(1).max(100).default('SalePilot'),
  WEBAUTHN_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    )
    .refine((origins) => origins.every(isExactOrigin), 'Cada origen debe ser http(s)://host[:puerto], sin ruta ni comodines.'),
  // PROPUESTA (ajustable): `preferred` acepta autenticadores sin PIN o biometría; `required` los rechaza.
  WEBAUTHN_USER_VERIFICATION: z.enum(['required', 'preferred', 'discouraged']).default('preferred'),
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
  if (config.FILE_STORAGE_PROVIDER === 'r2') {
    need('R2_ACCESS_KEY_ID', config.R2_ACCESS_KEY_ID !== undefined);
    need('R2_SECRET_ACCESS_KEY', config.R2_SECRET_ACCESS_KEY !== undefined);
    need('R2_BUCKET', config.R2_BUCKET !== undefined);
    need('R2_ACCOUNT_ID', config.R2_ACCOUNT_ID !== undefined || config.R2_ENDPOINT !== undefined);
    // El bucket es privado: las imágenes públicas salen por el CDN o por un dominio propio.
    need('FILE_PUBLIC_BASE_URL', config.FILE_PUBLIC_BASE_URL !== undefined);
  }
  // La cuenta de Wompi de la plataforma va completa o no va: media configuración dejaría cobros que no se pueden firmar o confirmar.
  const platformKeys = [config.WOMPI_PLATFORM_PUBLIC_KEY, config.WOMPI_PLATFORM_INTEGRITY_SECRET, config.WOMPI_PLATFORM_EVENTS_SECRET];
  if (platformKeys.some((value) => value !== undefined)) {
    need('WOMPI_PLATFORM_PUBLIC_KEY', config.WOMPI_PLATFORM_PUBLIC_KEY !== undefined);
    need('WOMPI_PLATFORM_INTEGRITY_SECRET', config.WOMPI_PLATFORM_INTEGRITY_SECRET !== undefined);
    need('WOMPI_PLATFORM_EVENTS_SECRET', config.WOMPI_PLATFORM_EVENTS_SECRET !== undefined);
  }
  if (config.ENCRYPTION_MASTER_KEY !== undefined) {
    need('ENCRYPTION_MASTER_KEY', isKeyOf32Bytes(config.ENCRYPTION_MASTER_KEY));
  }
  need('ENCRYPTION_PREVIOUS_KEYS', parsePreviousKeys(config.ENCRYPTION_PREVIOUS_KEYS, config.ENCRYPTION_KEY_ID) !== null);
  if (config.WEBAUTHN_RP_ID !== undefined) {
    need('WEBAUTHN_RP_ID', /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(config.WEBAUTHN_RP_ID));
    need('WEBAUTHN_ORIGINS', config.WEBAUTHN_ORIGINS.every((origin) => originMatchesRpId(origin, config.WEBAUTHN_RP_ID ?? '')));
  }
  if (config.NODE_ENV === 'production') {
    need('API_PUBLIC_URL', config.API_PUBLIC_URL?.startsWith('https://') === true);
    need('STORE_PUBLIC_DOMAIN', config.STORE_PUBLIC_DOMAIN !== undefined);
    need('GOOGLE_CLIENT_ID', config.GOOGLE_CLIENT_ID !== undefined);
    need('GOOGLE_CLIENT_SECRET', config.GOOGLE_CLIENT_SECRET !== undefined);
    need('GOOGLE_REDIRECT_URI', config.GOOGLE_REDIRECT_URI?.startsWith('https://') === true);
    need('WEBAUTHN_RP_ID', config.WEBAUTHN_RP_ID !== undefined);
    need('WEBAUTHN_ORIGINS', config.WEBAUTHN_ORIGINS.length > 0 && config.WEBAUTHN_ORIGINS.every((origin) => origin.startsWith('https://')));
    // En producción un origen con credenciales debe viajar cifrado.
    need('CORS_ALLOWED_ORIGINS', config.CORS_ALLOWED_ORIGINS.every((origin) => origin.startsWith('https://')));
    // El disco de la instancia es efímero y no se comparte: producción exige almacenamiento de objetos (R2).
    need('FILE_STORAGE_PROVIDER', config.FILE_STORAGE_PROVIDER !== 'local');
    need('ENCRYPTION_MASTER_KEY', config.ENCRYPTION_MASTER_KEY !== undefined);
    need('JOBS_SECRET', config.JOBS_SECRET !== undefined);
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
