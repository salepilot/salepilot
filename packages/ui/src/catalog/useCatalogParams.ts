import { useCallback, useEffect, useState } from 'react';

/**
 * Estado del catálogo en la dirección (`?entry=`, `?preview=`, `?disabled=`): se puede compartir y sobrevive a la recarga.
 * No usa router: el catálogo es una entrada aparte de cada app y solo lee y reemplaza la búsqueda de la ventana.
 * Con `syncUrl={false}` (catálogo incrustado en una pantalla con router) el estado vive solo en memoria.
 */
export const useCatalogParams = (syncUrl = true): [URLSearchParams, (next: Record<string, string>) => void] => {
  const [params, setParams] = useState(() => new URLSearchParams(syncUrl ? window.location.search : ''));

  useEffect(() => {
    if (!syncUrl) return undefined;
    const onPop = () => setParams(new URLSearchParams(window.location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [syncUrl]);

  const update = useCallback(
    (next: Record<string, string>) => {
      const merged = new URLSearchParams(syncUrl ? window.location.search : params.toString());
      Object.entries(next).forEach(([key, value]) => merged.set(key, value));
      if (syncUrl) window.history.replaceState(null, '', `${window.location.pathname}?${merged.toString()}`);
      setParams(merged);
    },
    [syncUrl, params],
  );

  return [params, update];
};
