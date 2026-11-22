import { useCallback, useRef, useState } from 'react';
import { useCpQuery } from '@/shared/api';
import { fetchAudit } from '../api/auditApi';
import type { AuditEntry } from '../api/auditSchema';
import { isRangeInverted, type AuditParams } from '../lib/auditParams';

export interface AuditLogState {
  items: readonly AuditEntry[] | null;
  error: unknown;
  isLoading: boolean;
  isRefreshing: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  moreError: unknown;
  refresh: () => void;
  loadMore: () => void;
}

interface Extra {
  key: string;
  items: AuditEntry[];
  next: string | null;
}

/**
 * Audit Log con paginación por cursor sobre `useCpQuery`: la primera página se pide por cada cambio de filtro; «Cargar
 * más» agrega la siguiente sin perder lo visible. Un cambio de filtro o una recarga descartan lo acumulado.
 */
export const useAuditLog = (params: AuditParams, enabled: boolean): AuditLogState => {
  const key = JSON.stringify(params);
  const valid = !isRangeInverted(params);
  const query = useCpQuery(key, (signal) => fetchAudit(params, null, signal), enabled && valid);
  const [extra, setExtra] = useState<Extra | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  const inFlight = useRef(false);

  const current = extra?.key === key ? extra : null;
  const next = current ? current.next : (query.data?.nextCursor ?? null);

  const loadMore = useCallback((): void => {
    if (next === null || inFlight.current) return;
    inFlight.current = true;
    setIsLoadingMore(true);
    setMoreError(null);
    const controller = new AbortController();
    fetchAudit(params, next, controller.signal)
      .then((page) => setExtra((previous) => ({ key, items: [...(previous?.key === key ? previous.items : []), ...page.items], next: page.nextCursor })))
      .catch((failure: unknown) => setMoreError(failure))
      .finally(() => {
        inFlight.current = false;
        setIsLoadingMore(false);
      });
  }, [next, params, key]);

  const refresh = useCallback((): void => {
    setExtra(null);
    setMoreError(null);
    query.refresh();
  }, [query]);

  const base = query.data?.items ?? null;
  return {
    items: base === null ? null : [...base, ...(current?.items ?? [])],
    error: query.error,
    isLoading: query.isLoading,
    isRefreshing: query.isRefreshing,
    hasMore: next !== null,
    isLoadingMore,
    moreError,
    refresh,
    loadMore,
  };
};
