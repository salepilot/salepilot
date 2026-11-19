import { useSyncExternalStore } from 'react';

/** true si la consulta CSS coincide (p. ej. "(min-width: 1024px)"). Sin matchMedia (pruebas, servidor) es false. */
export const useMediaQuery = (query: string): boolean => {
  const subscribe = (onChange: () => void): (() => void) => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
    const list = window.matchMedia(query);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  };
  const getSnapshot = (): boolean =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : false;

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
};
