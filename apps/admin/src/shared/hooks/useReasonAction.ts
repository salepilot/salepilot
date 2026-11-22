import { useCallback, useRef, useState } from 'react';
import { ApiError } from '@/shared/api';

export interface ReasonActionState<Target, Payload> {
  /** Elemento sobre el que se abrió el diálogo, o `null` si está cerrado. */
  target: Target | null;
  isPending: boolean;
  error: unknown;
  /** 409 con el código indicado: otra persona cambió el recurso mientras se editaba. */
  isConflict: boolean;
  /** 422: el servidor rechazó valores. */
  isInvalid: boolean;
  open: (target: Target) => void;
  close: () => void;
  submit: (reason: string, payload: Payload) => void;
  clearError: () => void;
}

const newKey = (): string => crypto.randomUUID();

/**
 * Acción de escritura con confirmación y motivo (patrón común de Flags y Usuarios). La clave de idempotencia es UNA por
 * intento: se crea al abrir el diálogo y se conserva en los reintentos; si cambian el motivo o los datos, se usa otra.
 * Un envío en curso bloquea otro (el doble clic no duplica la petición).
 */
export const useReasonAction = <Target, Payload, Result>(
  run: (target: Target, payload: Payload, reason: string, idempotencyKey: string) => Promise<Result>,
  onDone: (result: Result, target: Target) => void,
  conflictCode: string,
): ReasonActionState<Target, Payload> => {
  const [target, setTarget] = useState<Target | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const key = useRef('');
  const used = useRef<string | null>(null);
  const inFlight = useRef(false);

  const open = useCallback((next: Target): void => {
    key.current = newKey();
    used.current = null;
    setError(null);
    setTarget(next);
  }, []);

  const close = useCallback((): void => {
    if (inFlight.current) return;
    setTarget(null);
    setError(null);
  }, []);

  const clearError = useCallback((): void => {
    key.current = newKey();
    used.current = null;
    setError(null);
  }, []);

  const submit = useCallback(
    (reason: string, payload: Payload): void => {
      if (target === null || inFlight.current) return;
      const clean = reason.trim();
      const fingerprint = JSON.stringify([clean, payload]);
      if (used.current !== null && used.current !== fingerprint) key.current = newKey();
      used.current = fingerprint;
      inFlight.current = true;
      setIsPending(true);
      setError(null);
      run(target, payload, clean, key.current)
        .then((result) => {
          setTarget(null);
          onDone(result, target);
        })
        .catch((failure: unknown) => setError(failure))
        .finally(() => {
          inFlight.current = false;
          setIsPending(false);
        });
    },
    [target, run, onDone],
  );

  const isConflict = error instanceof ApiError && error.status === 409 && error.code === conflictCode;
  const isInvalid = error instanceof ApiError && error.status === 422;
  return { target, isPending, error, isConflict, isInvalid, open, close, submit, clearError };
};
