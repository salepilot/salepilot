import { useCallback, useEffect, useRef, useState } from 'react';
import { useDebounce } from './useDebounce';

/** Espera estándar de los campos de búsqueda de los listados (patrón P1; PROPUESTA ajustable). */
export const SEARCH_DRAFT_DEBOUNCE_MS = 300;

/**
 * Borrador de un campo de búsqueda sincronizado con un valor externo (normalmente un parámetro de la URL).
 *
 * - Escribir actualiza el borrador al instante y confirma (`onCommit`) tras `delayMs` sin teclear.
 * - Si el valor externo cambia por otra vía (atrás, enlace, limpiar filtros), el borrador lo sigue.
 * - Distingue «lo que escribí yo» de «lo que llegó de fuera» con el último valor confirmado, sin bucles.
 *
 * Quien confirma decide cómo: en listados se usa `setSearchParams(..., { replace: true })` para no apilar
 * una entrada de historial por tecla.
 */
export function useSearchDraft(value: string, onCommit: (next: string) => void, delayMs: number = SEARCH_DRAFT_DEBOUNCE_MS) {
  const [draft, setDraft] = useState(value);
  const debounced = useDebounce(draft, delayMs);
  const committed = useRef(value);
  const commitRef = useRef(onCommit);
  useEffect(() => {
    commitRef.current = onCommit;
  });

  useEffect(() => {
    if (debounced === committed.current) return;
    committed.current = debounced;
    commitRef.current(debounced);
  }, [debounced]);

  useEffect(() => {
    if (value === committed.current) return;
    committed.current = value;
    setDraft(value);
  }, [value]);

  /** Vacía el borrador sin confirmar nada (el llamador limpia por su cuenta, p. ej. todos los filtros). */
  const reset = useCallback(() => {
    committed.current = '';
    setDraft('');
  }, []);

  /** Vacía el borrador y confirma el vacío si había un valor aplicado. */
  const clear = useCallback(() => {
    const hadValue = committed.current !== '';
    committed.current = '';
    setDraft('');
    if (hadValue) commitRef.current('');
  }, []);

  return { draft, setDraft, reset, clear };
}
