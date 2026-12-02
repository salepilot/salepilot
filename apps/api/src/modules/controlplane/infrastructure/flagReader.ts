import type { FlagReader } from '../../../shared/flags.js';
import type { CpFlagStore } from '../application/ports.js';
import { findFlag, type FlagRecord } from '../domain/flags.js';

/** Cuánto se reutiliza la lectura de banderas (un cambio del Control Plane rige en menos de este tiempo). PROPUESTA ajustable. */
const CACHE_MS = 10_000;

/**
 * Evalúa las banderas del catálogo con lo que guardó el Control Plane. Orden: excepción del negocio, valor global y, si
 * nadie la cambió, el valor del catálogo. Las excepciones por segmento no se evalúan todavía: el servidor aún no clasifica
 * a los negocios en segmentos. Si la lectura falla se usa el último valor bueno, y sin él el del catálogo.
 */
export const createFlagReader = (store: CpFlagStore, sandboxOverrides?: (tenantId: string) => Readonly<Record<string, boolean>> | undefined): FlagReader => {
  let cache: { at: number; records: Map<string, FlagRecord> } | null = null;
  const records = async (): Promise<Map<string, FlagRecord>> => {
    if (cache === null || Date.now() - cache.at > CACHE_MS) {
      try {
        cache = { at: Date.now(), records: new Map((await store.list()).map((record) => [record.key, record])) };
      } catch {
        cache = { at: Date.now() - CACHE_MS + 2_000, records: cache?.records ?? new Map() };
      }
    }
    return cache.records;
  };
  return {
    enabled: async (key, tenantId) => {
      // Escenario del sandbox: solo existe para el negocio de pruebas etiquetado (lo decide el gate, nunca este lector).
      const scenario = tenantId === null ? undefined : sandboxOverrides?.(tenantId)?.[key];
      if (scenario !== undefined) return scenario;
      const stored = (await records()).get(key);
      const override = tenantId === null ? undefined : stored?.overrides.find((item) => item.scope.kind === 'tenant' && item.scope.id === tenantId);
      return override?.enabled ?? stored?.enabled ?? findFlag(key)?.defaultEnabled ?? false;
    },
  };
};
