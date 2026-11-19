import { useCallback, useEffect, useState } from 'react';
import { fetchTenant } from '../api/tenantsApi';
import type { Tenant } from '../api/tenantSchema';

export interface TenantState {
  data: Tenant | null;
  error: unknown;
  /** Primera carga de esta ficha (esqueleto con dimensiones finales). */
  isLoading: boolean;
  /** Recarga con la ficha visible (sin esqueleto). */
  isRefreshing: boolean;
  refresh: () => void;
  /** Aplica el negocio que devolvió una acción (suspender o reactivar) sin pedir la ficha otra vez. */
  apply: (tenant: Tenant) => void;
  /** Vuelve a pedir la ficha y devuelve el negocio actual (o `null` si falló: entonces la pantalla muestra el error). */
  reload: () => Promise<Tenant | null>;
}

interface Settled {
  key: string;
  error: unknown;
}

/**
 * Consulta de la ficha: UNA petición por negocio (cancela la anterior al cambiar de ficha). El resultado de una acción
 * se aplica directamente, así la ficha muestra el estado nuevo sin recargar la pantalla.
 */
export const useTenant = (tenantId: string, enabled: boolean): TenantState => {
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<Tenant | null>(null);
  const [settled, setSettled] = useState<Settled | null>(null);
  const key = `${tenantId}|${tick}`;

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    fetchTenant(tenantId, controller.signal)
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
  }, [enabled, key, tenantId]);

  const refresh = useCallback((): void => setTick((current) => current + 1), []);
  const apply = useCallback((tenant: Tenant): void => setData(tenant), []);
  const reload = useCallback(async (): Promise<Tenant | null> => {
    try {
      const fresh = await fetchTenant(tenantId, new AbortController().signal);
      setData(fresh);
      return fresh;
    } catch {
      setTick((current) => current + 1);
      return null;
    }
  }, [tenantId]);

  // Los datos de otra ficha no se muestran: si cambió el id, esperan a la nueva.
  const visible = data !== null && data.id === tenantId ? data : null;
  const pending = enabled && settled?.key !== key;
  return {
    data: visible,
    error: pending ? null : (settled?.error ?? null),
    isLoading: pending && visible === null,
    isRefreshing: pending && visible !== null,
    refresh,
    apply,
    reload,
  };
};
