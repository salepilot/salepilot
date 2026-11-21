import { useCallback, useRef, useState } from 'react';
import { ApiError } from '@/shared/api';
import { changeTenantState, type TenantTransition } from '../api/tenantsApi';
import type { Tenant } from '../api/tenantSchema';
import { TENANT_STATE_CONFLICT_CODE } from '../lib/tenants.constants';

export interface TransitionState {
  /** Acción abierta en el diálogo, o `null` si no hay ninguno. */
  transition: TenantTransition | null;
  /** Hay una petición en curso: el diálogo deshabilita sus botones y no admite otro envío. */
  isPending: boolean;
  /** Error del último intento (se muestra en el diálogo; el motivo escrito se conserva). */
  error: unknown;
  /** El estado ya cambió en el servidor (409): se ofrece recargar la ficha sin perder el motivo. */
  isConflict: boolean;
  open: (transition: TenantTransition) => void;
  close: () => void;
  submit: (reason: string) => void;
  /** Tras recargar la ficha por un conflicto: se limpia el error y el siguiente intento lleva clave nueva. */
  clearConflict: () => void;
}

const newKey = (): string => crypto.randomUUID();

/**
 * Flujo de suspender o reactivar. La clave de idempotencia es UNA por intento: se crea al abrir el diálogo y se
 * conserva en los reintentos (un fallo de red o un 5xx no repite el efecto si el servidor sí lo aplicó). Un envío
 * en curso bloquea otro (el doble clic no duplica la petición).
 */
export const useTenantTransition = (tenantId: string, onDone: (tenant: Tenant, transition: TenantTransition) => void): TransitionState => {
  const [transition, setTransition] = useState<TenantTransition | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const key = useRef('');
  /** Motivo con el que se usó la clave: si la persona lo edita tras un fallo, el intento nuevo lleva otra clave. */
  const usedReason = useRef<string | null>(null);
  const inFlight = useRef(false);

  const open = useCallback((next: TenantTransition): void => {
    key.current = newKey();
    usedReason.current = null;
    setError(null);
    setTransition(next);
  }, []);

  const close = useCallback((): void => {
    if (inFlight.current) return;
    setTransition(null);
    setError(null);
  }, []);

  const clearConflict = useCallback((): void => {
    key.current = newKey();
    usedReason.current = null;
    setError(null);
  }, []);

  const submit = useCallback(
    (reason: string): void => {
      if (transition === null || inFlight.current) return;
      const clean = reason.trim();
      if (usedReason.current !== null && usedReason.current !== clean) key.current = newKey();
      usedReason.current = clean;
      inFlight.current = true;
      setIsPending(true);
      setError(null);
      changeTenantState(transition, tenantId, clean, key.current)
        .then((tenant) => {
          setTransition(null);
          onDone(tenant, transition);
        })
        .catch((failure: unknown) => setError(failure))
        .finally(() => {
          inFlight.current = false;
          setIsPending(false);
        });
    },
    [transition, tenantId, onDone],
  );

  const isConflict = error instanceof ApiError && error.status === 409 && error.code === TENANT_STATE_CONFLICT_CODE;
  return { transition, isPending, error, isConflict, open, close, submit, clearConflict };
};
