import { z } from 'zod';

/** Modo de Vite en desarrollo local (en pruebas es 'test'). Solo ahí existen los mocks y las herramientas de desarrollo. */
export const isDevelopmentMode: boolean = import.meta.env.MODE === 'development';

export const CP_ENVIRONMENTS = ['production', 'staging', 'sandbox', 'development'] as const;
export type CpEnvironment = (typeof CP_ENVIRONMENTS)[number];

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().min(1).default('/api/v1'),
  /** Mocks MSW de `/cp/*`: solo cuentan en desarrollo; sin valor se encienden allí y nunca fuera de él. */
  VITE_API_MOCKING: z.enum(['true', 'false']).optional(),
  /** Dirección del panel de negocio, destino del traspaso de una suplantación. Sin valor: `http://localhost:3000` en desarrollo y sin traspaso fuera de él. */
  VITE_PANEL_URL: z.string().url().optional(),
  /** Entorno que muestra el banner fijo. Sin valor: «development» en desarrollo y «production» fuera de él. */
  VITE_CP_ENVIRONMENT: z.enum(CP_ENVIRONMENTS).optional(),
});

const parsed = envSchema.safeParse(import.meta.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`).join('\n');
  throw new Error(`[Env Validation Error] Variables de entorno inválidas en apps/admin:\n${issues}`);
}

export const env = parsed.data;

/** Los mocks solo se activan en `npm run dev:admin`: ni staging ni producción ni la compilación los incluyen. */
export const isMockingEnabled: boolean = isDevelopmentMode && env.VITE_API_MOCKING !== 'false';

/** Origen del panel (solo `http` o `https`); `null` si no está configurado: entonces el traspaso no se ofrece. */
const panelOrigin = (): string | null => {
  const raw = env.VITE_PANEL_URL ?? (isDevelopmentMode ? 'http://localhost:3000' : undefined);
  if (raw === undefined) return null;
  const url = new URL(raw);
  return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
};
export const PANEL_ORIGIN: string | null = panelOrigin();

export const cpEnvironment: CpEnvironment = env.VITE_CP_ENVIRONMENT ?? (isDevelopmentMode ? 'development' : 'production');
