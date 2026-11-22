import { useCallback } from 'react';
import { useCpQuery } from '@/shared/api';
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

/**
 * Consulta de la ficha sobre `useCpQuery` (R10-CP-07): UNA petición por negocio (cancela la anterior al cambiar de
 * ficha). El resultado de una acción se aplica directamente, así la ficha muestra el estado nuevo sin recargar.
 */
export const useTenant = (tenantId: string, enabled: boolean): TenantState => {
  const query = useCpQuery(tenantId, (signal) => fetchTenant(tenantId, signal), enabled);
  const { setData, refresh } = query;

  const apply = useCallback((tenant: Tenant): void => setData(tenant), [setData]);
  const reload = useCallback(async (): Promise<Tenant | null> => {
    try {
      const fresh = await fetchTenant(tenantId, new AbortController().signal);
      setData(fresh);
      return fresh;
    } catch {
      refresh();
      return null;
    }
  }, [tenantId, setData, refresh]);

  // Los datos de otra ficha no se muestran: si cambió el id, esperan a la nueva.
  const visible = query.data !== null && query.data.id === tenantId ? query.data : null;
  const pending = query.isLoading || query.isRefreshing;
  return {
    data: visible,
    error: query.error,
    isLoading: pending && visible === null,
    isRefreshing: pending && visible !== null,
    refresh,
    apply,
    reload,
  };
};
