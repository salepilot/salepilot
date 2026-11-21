import { useCallback, useEffect, useRef, useState } from 'react';
import { nowMs } from '@/shared/lib';
import { fetchOverview } from '../api/metricsApi';
import type { Overview } from '../api/overviewSchema';
import { REVALIDATE_AFTER_MS } from '../lib/dashboard.constants';
import type { DashboardParams } from '../lib/dashboardParams';

export interface OverviewState {
  data: Overview | null;
  error: unknown;
  /** Primera carga sin datos que mostrar (esqueleto). */
  isLoading: boolean;
  /** Recarga con datos visibles (indicador discreto, sin esqueleto). */
  isRefreshing: boolean;
  updatedAt: Date | null;
  refresh: () => void;
}

interface Settled {
  key: string;
  error: unknown;
}

/**
 * Consulta del dashboard sin librería: una petición por cambio de filtros o por «Actualizar», cancelando la anterior
 * (`AbortController`) y sin carreras (una respuesta de otra consulta no se aplica). Sin polling: revalida al volver
 * a la pestaña cuando pasaron `REVALIDATE_AFTER_MS`. Conserva los datos anteriores mientras recarga y si la recarga falla.
 * «Cargando» se deriva de la clave de la consulta (sin estado que se active dentro del efecto).
 */
export const useOverview = (params: DashboardParams, enabled: boolean): OverviewState => {
  const { from, to, status, tenantId } = params;
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<Overview | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [settled, setSettled] = useState<Settled | null>(null);
  const lastLoad = useRef(0);
  const key = `${from}|${to}|${status ?? ''}|${tenantId ?? ''}|${tick}`;

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    fetchOverview({ from, to, status, tenantId, view: 'chart' }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setUpdatedAt(new Date(nowMs()));
        lastLoad.current = nowMs();
        setSettled({ key, error: null });
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        setSettled({ key, error: failure });
      });
    return () => controller.abort();
  }, [enabled, key, from, to, status, tenantId]);

  const refresh = useCallback((): void => setTick((current) => current + 1), []);

  useEffect(() => {
    if (!enabled) return undefined;
    const onVisible = (): void => {
      if (document.visibilityState === 'visible' && nowMs() - lastLoad.current >= REVALIDATE_AFTER_MS) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [enabled, refresh]);

  const pending = enabled && settled?.key !== key;
  return {
    data,
    error: pending ? null : (settled?.error ?? null),
    isLoading: pending && data === null,
    isRefreshing: pending && data !== null,
    updatedAt,
    refresh,
  };
};
