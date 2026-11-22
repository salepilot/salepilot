import { useCallback, useRef, useState } from 'react';
import { ApiError } from '@/shared/api';
import { requestRecoveryCodesRegenerate } from '../api/authApi';
import { useSession } from '../session/SessionContext';

/** Código de la API cuando la misma clave de idempotencia ya emitió códigos (no se vuelven a mostrar). */
export const RECOVERY_CODES_ALREADY_ISSUED = 'recovery_codes_already_issued';

export interface RegenerateState {
  isOpen: boolean;
  isPending: boolean;
  /** Error del último intento (el diálogo sigue abierto y la sesión no se cierra). */
  error: unknown;
  /** 422: el TOTP no es válido (el servidor no responde 401 para no cerrar la sesión). */
  isInvalidCode: boolean;
  /** 409 `recovery_codes_already_issued`: la clave ya se usó; el siguiente intento lleva otra. */
  isAlreadyIssued: boolean;
  /** Códigos recién emitidos: solo en este estado local, hasta que la persona confirma que los guardó. */
  codes: readonly string[] | null;
  open: () => void;
  close: () => void;
  submit: (code: string) => void;
  dismissCodes: () => void;
}

const newKey = (): string => crypto.randomUUID();

/**
 * Regenerar los códigos de recuperación. Una clave de idempotencia por intento: se conserva en los reintentos por red o
 * 5xx (si el servidor ya los emitió, responde 409 sin repetir el efecto) y se renueva si cambia el código o tras un
 * rechazo definitivo (4xx). Un envío en curso bloquea otro.
 */
export const useRecoveryCodesRegenerate = (): RegenerateState => {
  const { updateAccount } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [codes, setCodes] = useState<readonly string[] | null>(null);
  const key = useRef('');
  const usedCode = useRef<string | null>(null);
  const inFlight = useRef(false);

  const open = useCallback((): void => {
    key.current = newKey();
    usedCode.current = null;
    setError(null);
    setIsOpen(true);
  }, []);

  const close = useCallback((): void => {
    if (inFlight.current) return;
    setIsOpen(false);
    setError(null);
  }, []);

  const submit = useCallback(
    (code: string): void => {
      if (inFlight.current) return;
      if (usedCode.current !== null && usedCode.current !== code) key.current = newKey();
      usedCode.current = code;
      inFlight.current = true;
      setIsPending(true);
      setError(null);
      requestRecoveryCodesRegenerate(code, key.current)
        .then((issued) => {
          setIsOpen(false);
          setCodes(issued);
          updateAccount({ recoveryCodesRemaining: issued.length });
        })
        .catch((failure: unknown) => {
          if (failure instanceof ApiError && failure.status < 500) {
            key.current = newKey();
            usedCode.current = null;
          }
          setError(failure);
        })
        .finally(() => {
          inFlight.current = false;
          setIsPending(false);
        });
    },
    [updateAccount],
  );

  const dismissCodes = useCallback((): void => setCodes(null), []);

  const isInvalidCode = error instanceof ApiError && error.status === 422;
  const isAlreadyIssued = error instanceof ApiError && error.status === 409 && error.code === RECOVERY_CODES_ALREADY_ISSUED;
  return { isOpen, isPending, error, isInvalidCode, isAlreadyIssued, codes, open, close, submit, dismissCodes };
};
