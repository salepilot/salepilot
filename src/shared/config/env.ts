import { z } from 'zod';
import { resolveApiMocking } from './mocking';
import { SURFACE_DOMAIN_DEFAULTS } from './surface.defaults';

/** Modo de Vite en desarrollo local (en pruebas es 'test'). Solo ahí se muestran todas las funciones para controlarlas. */
export const isDevelopmentMode: boolean = import.meta.env.MODE === 'development';

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().default('/api/v1'),
  VITE_API_MOCKING: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => resolveApiMocking(val, import.meta.env.MODE)),
  VITE_APP_ENV: z
    .enum(['development', 'test', 'staging', 'production'])
    .default('development'),
  /** Muestra «Próximamente» para lo que aún no está disponible (passkeys si están apagadas y verificación en dos pasos). */
  VITE_AUTH_UPCOMING_METHODS_VISIBLE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((val) => val === 'true'),
  /** Clave pública de Cloudflare Turnstile (la secreta vive solo en el backend). */
  VITE_TURNSTILE_SITE_KEY: z.string().optional(),
  /** Origen https donde se sirven las imágenes del catálogo (CDN o dominio del bucket: `FILE_PUBLIC_BASE_URL` del API). Se suma a `img-src` de la CSP al construir. */
  VITE_MEDIA_ORIGIN: z.string().optional(),
  VITE_TRIAL_DAYS: z.string().optional().default('14'),
  /** Dominio público: el panel vive en <VITE_PANEL_SUBDOMAIN>.<dominio> y cada tienda en <slug>.<dominio>. */
  VITE_PUBLIC_DOMAIN: z.string().min(1).default(SURFACE_DOMAIN_DEFAULTS.publicDomain),
  VITE_PANEL_SUBDOMAIN: z.string().min(1).default(SURFACE_DOMAIN_DEFAULTS.panelSubdomain),
  /** Dominio de las superficies en local (solo pnpm dev): <subdominio>.<dominio local>:<puerto>. */
  VITE_LOCAL_DOMAIN: z.string().min(1).default(SURFACE_DOMAIN_DEFAULTS.localDomain),
  /** Muestra «Continuar con Google». Sin valor: visible en desarrollo y oculto fuera de él (solo se enciende si el backend ya tiene el proveedor). */
  VITE_AUTH_GOOGLE_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? isDevelopmentMode : val === 'true')),
  /** Administración de la verificación en dos pasos. Sin valor: visible en desarrollo y oculta fuera de él (la API necesita ENCRYPTION_MASTER_KEY). */
  VITE_AUTH_2FA_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? isDevelopmentMode : val === 'true')),
  /** Inicio de sesión y administración de passkeys. Sin valor: visible en desarrollo y oculto fuera de él (requiere WEBAUTHN_* en la API). */
  VITE_AUTH_PASSKEY_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? isDevelopmentMode : val === 'true')),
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
