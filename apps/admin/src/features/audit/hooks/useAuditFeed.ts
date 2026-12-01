import { useCallback, useEffect, useState } from 'react';
import { fetchAudit, type AuditEntry } from '../api/auditApi';
import type { AuditFilters } from '../lib/auditParams';

export interface AuditFeed {
  items: AuditEntry[] | null;
  hasMore: boolean;
  error: unknown;
  isLoading: boolean;
  isLoadingMore: boolean;
  /** Error al pedir la página siguiente (los registros ya cargados se conservan). */
  moreError: unknown;
  refresh: () => void;
  loadMore: () => void;
}

interface Loaded {
  key: string;
  items: AuditEntry[];
  nextCursor: string | null;
}

interface Failed {
  key: string;
  error: unknown;
}

/**
 * Audit Log paginado por cursor: la primera página se pide por cambio de filtros (cancelando la anterior) y «Cargar más»
 * agrega la siguiente sin perder lo ya visto. Una respuesta de otros filtros nunca se mezcla (se descarta por clave).
 */
export const useAuditFeed = (filters: AuditFilters, enabled: boolean): AuditFeed => {
  const { action, tenantId, from, to } = filters;
  const [tick, setTick] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [more, setMore] = useState<{ key: string; pending: boolean; error: unknown }>({ key: '', pending: false, error: null });
  const key = `${action}|${tenantId}|${from}|${to}|${tick}`;

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    fetchAudit({ action, tenantId, from, to }, null, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setLoaded({ key, items: page.items, nextCursor: page.nextCursor });
        setFailed(null);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFailed({ key, error });
      });
    return () => controller.abort();
  }, [enabled, key, action, tenantId, from, to]);

  const loadMore = useCallback((): void => {
    if (loaded === null || loaded.nextCursor === null || more.pending) return;
    const { key: loadedKey, nextCursor } = loaded;
    setMore({ key: loadedKey, pending: true, error: null });
    fetchAudit({ action, tenantId, from, to }, nextCursor, new AbortController().signal)
      .then((page) => {
        setLoaded((current) =>
          current !== null && current.key === loadedKey ? { key: loadedKey, items: [...current.items, ...page.items], nextCursor: page.nextCursor } : current,
        );
        setMore({ key: loadedKey, pending: false, error: null });
      })
      .catch((error: unknown) => setMore({ key: loadedKey, pending: false, error }));
  }, [loaded, more.pending, action, tenantId, from, to]);

  const refresh = useCallback((): void => setTick((current) => current + 1), []);

  const settled = loaded?.key === key || failed?.key === key;
  const visible = loaded !== null && loaded.key === key ? loaded : null;
  return {
    items: visible?.items ?? (enabled && !settled ? (loaded?.items ?? null) : null),
    hasMore: visible?.nextCursor != null,
    error: failed?.key === key ? failed.error : null,
    isLoading: enabled && !settled && loaded === null,
    isLoadingMore: more.pending,
    moreError: more.key === loaded?.key ? more.error : null,
    refresh,
    loadMore,
  };
};
