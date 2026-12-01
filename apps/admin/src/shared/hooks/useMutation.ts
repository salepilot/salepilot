import { useCallback, useRef, useState } from 'react';

export interface MutationState<TInput> {
  /** Hay una petición en curso: el formulario deshabilita sus botones y no admite otro envío. */
  isPending: boolean;
  /** Error del último intento (el formulario conserva lo escrito). */
  error: unknown;
  submit: (input: TInput) => void;
  /** Descarta el error y empieza un intento nuevo (otra clave de idempotencia). */
  reset: () => void;
}

const newKey = (): string => crypto.randomUUID();

/**
 * Acción con efecto en el servidor. La clave de idempotencia es UNA por intento: se conserva mientras los datos no cambian
 * (un fallo de red o un 5xx no repite el efecto si el servidor sí lo aplicó) y cambia si la persona edita lo enviado.
 * Un envío en curso bloquea otro (el doble clic no duplica la petición).
 */
export const useMutation = <TInput, TResult>(
  run: (input: TInput, idempotencyKey: string) => Promise<TResult>,
  onSuccess: (result: TResult, input: TInput) => void,
): MutationState<TInput> => {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const key = useRef(newKey());
  const lastInput = useRef<string | null>(null);
  const inFlight = useRef(false);

  const reset = useCallback((): void => {
    key.current = newKey();
    lastInput.current = null;
    setError(null);
  }, []);

  const submit = useCallback(
    (input: TInput): void => {
      if (inFlight.current) return;
      const fingerprint = JSON.stringify(input);
      if (lastInput.current !== null && lastInput.current !== fingerprint) key.current = newKey();
      lastInput.current = fingerprint;
      inFlight.current = true;
      setIsPending(true);
      setError(null);
      run(input, key.current)
        .then((result) => {
          key.current = newKey();
          lastInput.current = null;
          onSuccess(result, input);
        })
        .catch((failure: unknown) => setError(failure))
        .finally(() => {
          inFlight.current = false;
          setIsPending(false);
        });
    },
    [run, onSuccess],
  );

  return { isPending, error, submit, reset };
};
