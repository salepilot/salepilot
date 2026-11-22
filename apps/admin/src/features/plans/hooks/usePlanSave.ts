import { useCallback, useRef, useState } from 'react';
import { ApiError } from '@/shared/api';
import { savePlan } from '../api/plansApi';
import type { PlanCatalog } from '../api/planSchema';
import type { PlanChange } from '../lib/planForm';
import { VERSION_CONFLICT_CODE, type PlanId } from '../lib/plans.constants';

export interface PlanSaveState {
  /** El diálogo de confirmación está abierto con este cambio pendiente. */
  pending: PlanChange | null;
  isPending: boolean;
  error: unknown;
  /** La versión cambió en el servidor (409): se ofrece cargar la más reciente sin perder el motivo. */
  isConflict: boolean;
  /** El servidor rechazó valores (422): se muestran los campos indicados. */
  isInvalid: boolean;
  open: (change: PlanChange) => void;
  close: () => void;
  submit: (reason: string, version: number) => void;
  clearConflict: () => void;
}

const newKey = (): string => crypto.randomUUID();

/**
 * Flujo de guardar un plan con confirmación. La clave de idempotencia es UNA por intento (se crea al abrir el diálogo y
 * se conserva en los reintentos); si cambian el motivo, se usa otra. Un envío en curso bloquea otro.
 */
export const usePlanSave = (planId: PlanId, onSaved: (catalog: PlanCatalog) => void): PlanSaveState => {
  const [pending, setPending] = useState<PlanChange | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const key = useRef('');
  const usedReason = useRef<string | null>(null);
  const inFlight = useRef(false);

  const open = useCallback((change: PlanChange): void => {
    key.current = newKey();
    usedReason.current = null;
    setError(null);
    setPending(change);
  }, []);

  const close = useCallback((): void => {
    if (inFlight.current) return;
    setPending(null);
    setError(null);
  }, []);

  const clearConflict = useCallback((): void => {
    key.current = newKey();
    usedReason.current = null;
    setError(null);
  }, []);

  const submit = useCallback(
    (reason: string, version: number): void => {
      if (pending === null || inFlight.current) return;
      const clean = reason.trim();
      if (usedReason.current !== null && usedReason.current !== clean) key.current = newKey();
      usedReason.current = clean;
      inFlight.current = true;
      setIsPending(true);
      setError(null);
      savePlan(planId, pending, clean, version, key.current)
        .then((catalog) => {
          setPending(null);
          onSaved(catalog);
        })
        .catch((failure: unknown) => setError(failure))
        .finally(() => {
          inFlight.current = false;
          setIsPending(false);
        });
    },
    [pending, planId, onSaved],
  );

  const isConflict = error instanceof ApiError && error.status === 409 && error.code === VERSION_CONFLICT_CODE;
  const isInvalid = error instanceof ApiError && error.status === 422;
  return { pending, isPending, error, isConflict, isInvalid, open, close, submit, clearConflict };
};
