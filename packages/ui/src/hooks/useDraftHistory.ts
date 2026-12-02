import { useCallback, useEffect, useRef, useState } from 'react';

const HISTORY_LIMIT = 30;
/** Agrupa cambios rápidos (tipear un título, arrastrar un color) en un solo paso de historial. */
const COMMIT_DELAY_MS = 450;

interface History<T> {
  past: T[];
  future: T[];
  /** Último valor estable, ya convertido en paso del historial. */
  last: T;
}

/** ¿El foco está en un campo donde Ctrl+Z debe deshacer texto y no el borrador? */
const isTextEntry = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (!(target instanceof HTMLInputElement)) return false;
  return !['range', 'color', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset'].includes(target.type);
};

interface DraftHistoryOptions<T> {
  /** Valor vigente del borrador. */
  current: T;
  /** Cuando cambia, el historial deja de ser válido (cambio externo, versión restaurada, imágenes subidas). */
  resetKey: number;
  /** Valor con el que arranca el historial tras un reinicio. */
  resetValue: T;
  enabled: boolean;
  /** Pone un valor del historial en el formulario. */
  apply: (value: T) => void;
  announceUndo: string;
  announceRedo: string;
}

/**
 * Patrón P11: historial de un borrador con deshacer y rehacer, sin salir del editor ni guardar. Sobrevive al guardado
 * (también al autoguardado). Ctrl+Z y Ctrl+Shift+Z funcionan salvo dentro de un campo de texto, donde deshacen texto.
 */
export const useDraftHistory = <T>({ current, resetKey, resetValue, enabled, apply, announceUndo, announceRedo }: DraftHistoryOptions<T>) => {
  const [history, setHistory] = useState<History<T>>(() => ({ past: [], future: [], last: current }));
  const [announcement, setAnnouncement] = useState('');
  const [historyKey, setHistoryKey] = useState(resetKey);

  // Un cambio externo hace inválido el historial anterior. Se ajusta durante el dibujo (estado derivado de props).
  if (historyKey !== resetKey) {
    setHistoryKey(resetKey);
    setHistory({ past: [], future: [], last: resetValue });
  }

  // Los valores se comparan por contenido: el formulario entrega un objeto nuevo en cada dibujo.
  const currentKey = JSON.stringify(current);
  const lastKey = JSON.stringify(history.last);
  const currentRef = useRef(current);
  useEffect(() => {
    currentRef.current = current;
  });

  // Agrupa los cambios seguidos y los convierte en un paso cuando la persona hace una pausa.
  useEffect(() => {
    if (currentKey === lastKey) return undefined;
    const timer = window.setTimeout(() => {
      const value = currentRef.current;
      setHistory((previous) =>
        JSON.stringify(previous.last) === JSON.stringify(value)
          ? previous
          : { past: [...previous.past, previous.last].slice(-HISTORY_LIMIT), future: [], last: value },
      );
    }, COMMIT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [currentKey, lastKey]);

  const undo = useCallback(() => {
    if (!enabled) return;
    const effectivePast = currentKey === lastKey ? history.past : [...history.past, history.last].slice(-HISTORY_LIMIT);
    const previous = effectivePast[effectivePast.length - 1];
    if (previous === undefined) return;
    setHistory({ past: effectivePast.slice(0, -1), future: [...history.future, current], last: previous });
    apply(previous);
    setAnnouncement(announceUndo);
  }, [announceUndo, apply, current, currentKey, enabled, history, lastKey]);

  const redo = useCallback(() => {
    if (!enabled) return;
    const next = history.future[history.future.length - 1];
    if (next === undefined) return;
    setHistory({ past: [...history.past, current].slice(-HISTORY_LIMIT), future: history.future.slice(0, -1), last: next });
    apply(next);
    setAnnouncement(announceRedo);
  }, [announceRedo, apply, current, enabled, history]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      if (isTextEntry(event.target)) return;
      event.preventDefault();
      if (key === 'y' || event.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, redo, undo]);

  return {
    undo,
    redo,
    canUndo: history.past.length > 0 || currentKey !== lastKey,
    canRedo: history.future.length > 0,
    announcement,
  };
};
