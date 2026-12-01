import { useCallback, useEffect, useRef, useState } from 'react';

export interface ResourceState<T> {
  data: T | null;
  error: unknown;
  /** Primera carga sin datos que mostrar (esqueleto con dimensiones finales). */
  isLoading: boolean;
  /** Recarga con datos visibles (atenuados, sin esqueleto). */
  isRefreshing: boolean;
  refresh: () => void;
  /** Aplica el resultado de una acción sin pedir el recurso otra vez. */
  apply: (next: T) => void;
}

interface Settled {
  key: string;
  error: unknown;
}

/**
 * Consulta de un recurso sin librería: UNA petición por cambio de `key`, cancelando la anterior (`AbortController`) y sin
 * carreras (una respuesta de otra consulta no se aplica). Conserva los datos anteriores mientras recarga y si la recarga
 * falla; «cargando» se deriva de la clave (sin estado que se active dentro del efecto).
 */
export const useResource = <T>(key: string, load: (signal: AbortSignal) => Promise<T>, enabled = true): ResourceState<T> => {
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<T | null>(null);
  const [settled, setSettled] = useState<Settled | null>(null);
  const fullKey = `${key}|${tick}`;
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    loadRef
      .current(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        setData(value);
        setSettled({ key: fullKey, error: null });
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        setSettled({ key: fullKey, error: failure });
      });
    return () => controller.abort();
  }, [enabled, fullKey]);

  const refresh = useCallback((): void => setTick((current) => current + 1), []);
  const apply = useCallback((value: T): void => setData(value), []);

  const pending = enabled && settled?.key !== fullKey;
  return {
    data,
    error: pending ? null : (settled?.error ?? null),
    isLoading: pending && data === null,
    isRefreshing: pending && data !== null,
    refresh,
    apply,
  };
};
