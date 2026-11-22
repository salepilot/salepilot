import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useOnlineStatus } from '@salepilot/ui';
import { nowMs } from '@/shared/lib';
import { classifyError, getRequestId, type ErrorKind } from './errors';

export interface CpQueryOptions {
  /** Sin polling: al volver a la pestaña se revalida si pasaron estos milisegundos desde la última carga correcta. */
  revalidateOnVisibleAfterMs?: number;
}

export interface CpQueryState<T> {
  data: T | null;
  /** Error de la última consulta de esta clave (null mientras carga o si fue bien). */
  error: unknown;
  /** Causa del error para elegir el estado: sin conexión, sin permiso, no encontrado, límite, servidor o red. */
  errorKind: ErrorKind | null;
  /** Id de solicitud del servidor para mostrarlo en el error (soporte). */
  requestId: string | undefined;
  /** Primera carga sin datos que mostrar (esqueleto con dimensiones finales). */
  isLoading: boolean;
  /** Recarga con datos visibles (datos e indicador discreto, sin esqueleto). */
  isRefreshing: boolean;
  isOffline: boolean;
  isForbidden: boolean;
  /** Hora de la última carga correcta. */
  updatedAt: Date | null;
  refresh: () => void;
  /** Sustituye los datos (resultado de una acción) sin pedirlos otra vez. */
  setData: Dispatch<SetStateAction<T | null>>;
}

interface Settled {
  key: string;
  error: unknown;
}

/**
 * Consulta del Control Plane sin librería (R10-CP-07): UNA petición por cambio de `key` o por `refresh`, cancelando la
 * anterior (`AbortController`) y sin carreras (una respuesta de otra clave no se aplica). Conserva los datos anteriores
 * mientras recarga y si la recarga falla. «Cargando» se deriva de la clave (sin estado que se active en el efecto). La
 * `key` debe cambiar con todo lo que use `fetcher`; el `fetcher` vigente se lee por ref.
 */
export const useCpQuery = <T>(
  key: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  enabled: boolean,
  options: CpQueryOptions = {},
): CpQueryState<T> => {
  const { revalidateOnVisibleAfterMs } = options;
  const online = useOnlineStatus();
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<T | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [settled, setSettled] = useState<Settled | null>(null);
  const fetcherRef = useRef(fetcher);
  const lastLoad = useRef(0);
  const requestKey = `${key}|${tick}`;

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    fetcherRef
      .current(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        lastLoad.current = nowMs();
        setUpdatedAt(new Date(lastLoad.current));
        setSettled({ key: requestKey, error: null });
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        setSettled({ key: requestKey, error: failure });
      });
    return () => controller.abort();
  }, [enabled, requestKey]);

  const refresh = useCallback((): void => setTick((current) => current + 1), []);

  useEffect(() => {
    if (!enabled || revalidateOnVisibleAfterMs === undefined) return undefined;
    const onVisible = (): void => {
      if (document.visibilityState === 'visible' && nowMs() - lastLoad.current >= revalidateOnVisibleAfterMs) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [enabled, refresh, revalidateOnVisibleAfterMs]);

  const pending = enabled && settled?.key !== requestKey;
  const error = pending ? null : (settled?.error ?? null);
  const errorKind = error === null ? null : classifyError(error, online);
  return {
    data,
    error,
    errorKind,
    requestId: getRequestId(error),
    isLoading: pending && data === null,
    isRefreshing: pending && data !== null,
    isOffline: errorKind === 'offline' || (!online && error !== null),
    isForbidden: errorKind === 'forbidden',
    updatedAt,
    refresh,
    setData,
  };
};
