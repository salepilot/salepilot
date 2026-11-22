import { useCallback, useRef, useState } from 'react';
import { ApiError, type CpAccount } from '@/shared/api';
import { resetAccountMfa } from '../api/accountsApi';
import { LAST_SUPER_ADMIN_CODE } from '../lib/accounts.constants';

export interface MfaResetState {
  /** Cuenta del diálogo abierto, o `null` si no hay ninguno. */
  target: CpAccount | null;
  isPending: boolean;
  error: unknown;
  isLastSuperAdmin: boolean;
  isNotFound: boolean;
  isForbidden: boolean;
  open: (account: CpAccount) => void;
  close: () => void;
  submit: (reason: string) => void;
}

const newKey = (): string => crypto.randomUUID();

/**
 * Restablecer el segundo factor de una cuenta. Una clave de idempotencia por intento (se crea al abrir y se conserva en
 * los reintentos por red o 5xx); si la persona cambia el motivo tras un fallo, el intento nuevo lleva otra. Un envío en
 * curso bloquea otro. `onClosedAfterNotFound` recarga la lista cuando la cuenta ya no existe.
 */
export const useAccountMfaReset = (onDone: (account: CpAccount) => void, onClosedAfterNotFound: () => void): MfaResetState => {
  const [target, setTarget] = useState<CpAccount | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const key = useRef('');
  const usedReason = useRef<string | null>(null);
  const inFlight = useRef(false);

  const open = useCallback((account: CpAccount): void => {
    key.current = newKey();
    usedReason.current = null;
    setError(null);
    setTarget(account);
  }, []);

  const isNotFound = error instanceof ApiError && error.status === 404;

  const close = useCallback((): void => {
    if (inFlight.current) return;
    setTarget(null);
    setError(null);
    if (isNotFound) onClosedAfterNotFound();
  }, [isNotFound, onClosedAfterNotFound]);

  const submit = useCallback(
    (reason: string): void => {
      if (target === null || inFlight.current) return;
      const clean = reason.trim();
      if (usedReason.current !== null && usedReason.current !== clean) key.current = newKey();
      usedReason.current = clean;
      inFlight.current = true;
      setIsPending(true);
      setError(null);
      resetAccountMfa(target.id, clean, key.current)
        .then((account) => {
          setTarget(null);
          onDone(account);
        })
        .catch((failure: unknown) => setError(failure))
        .finally(() => {
          inFlight.current = false;
          setIsPending(false);
        });
    },
    [target, onDone],
  );

  const isLastSuperAdmin = error instanceof ApiError && error.status === 409 && error.code === LAST_SUPER_ADMIN_CODE;
  const isForbidden = error instanceof ApiError && error.status === 403;
  return { target, isPending, error, isLastSuperAdmin, isNotFound, isForbidden, open, close, submit };
};
