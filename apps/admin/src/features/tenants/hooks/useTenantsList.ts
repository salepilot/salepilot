import { useCallback, useEffect, useState } from 'react';
import { fetchTenants } from '../api/tenantsApi';
import type { TenantPage } from '../api/tenantSchema';
import type { TenantsParams } from '../lib/tenantsParams';

export interface TenantsListState {
  data: TenantPage | null;
  error: unknown;
  /** Primera carga sin datos que mostrar (esqueleto con dimensiones finales). */
  isLoading: boolean;
  /** Recarga con datos visibles (datos atenuados e indicador, sin esqueleto). */
  isRefreshing: boolean;
  refresh: () => void;
}

interface Settled {
  key: string;
  error: unknown;
}

/**
 * Consulta del listado sin librería: UNA petición por cambio de búsqueda, estado, orden o página, cancelando la anterior
 * (`AbortController`) y sin carreras (una respuesta de otra consulta no se aplica). Conserva los datos anteriores mientras
 * recarga y si la recarga falla. «Cargando» se deriva de la clave de la consulta (sin estado que se active en el efecto).
 */
export const useTenantsList = (params: TenantsParams, enabled: boolean): TenantsListState => {
  const { q, status, sort, dir, page } = params;
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<TenantPage | null>(null);
  const [settled, setSettled] = useState<Settled | null>(null);
  const key = `${q}|${status ?? ''}|${sort}|${dir}|${page}|${tick}`;

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    fetchTenants({ q, status, sort, dir, page }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setSettled({ key, error: null });
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        setSettled({ key, error: failure });
      });
    return () => controller.abort();
  }, [enabled, key, q, status, sort, dir, page]);

  const refresh = useCallback((): void => setTick((current) => current + 1), []);

  const pending = enabled && settled?.key !== key;
  return {
    data,
    error: pending ? null : (settled?.error ?? null),
    isLoading: pending && data === null,
    isRefreshing: pending && data !== null,
    refresh,
  };
};
