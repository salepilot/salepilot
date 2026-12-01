import { useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Nombres de los parámetros de URL (identificadores, no texto visible). */
const URL_PARAMS = { page: 'page', limit: 'limit', query: 'q' } as const;

/** Parámetro de búsqueda compartido (la bandeja lo limpia junto con sus filtros). */
export const QUERY_PARAM = URL_PARAMS.query;

export interface UrlFiltersOptions {
  defaultPage?: number;
  defaultLimit?: number;
}

export function useUrlFilters(options: UrlFiltersOptions = {}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = useMemo(() => {
    const p = parseInt(searchParams.get(URL_PARAMS.page) || '', 10);
    return isNaN(p) || p < 1 ? (options.defaultPage || 1) : p;
  }, [searchParams, options.defaultPage]);

  const limit = useMemo(() => {
    const l = parseInt(searchParams.get(URL_PARAMS.limit) || '', 10);
    return isNaN(l) || l < 1 ? (options.defaultLimit || 10) : l;
  }, [searchParams, options.defaultLimit]);

  const query = useMemo(() => searchParams.get(URL_PARAMS.query) || '', [searchParams]);

  const getParam = useCallback((key: string): string => {
    return searchParams.get(key) || '';
  }, [searchParams]);

  const setParam = useCallback((key: string, value: string | number | boolean | null | undefined) => {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      if (value === null || value === undefined || value === '') {
        updated.delete(key);
      } else {
        updated.set(key, String(value));
      }
      return updated;
    }, { replace: true });
  }, [setSearchParams]);

  const setMultipleParams = useCallback((paramsRecord: Record<string, string | number | boolean | null | undefined>) => {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      Object.entries(paramsRecord).forEach(([k, v]) => {
        if (v === null || v === undefined || v === '') {
          updated.delete(k);
        } else {
          updated.set(k, String(v));
        }
      });
      return updated;
    }, { replace: true });
  }, [setSearchParams]);

  const setPage = useCallback((newPage: number) => {
    setParam(URL_PARAMS.page, newPage > 1 ? newPage : null);
  }, [setParam]);

  const setQuery = useCallback((newQuery: string) => {
    setMultipleParams({
      q: newQuery || null,
      page: null, // Reset page on new search query
    });
  }, [setMultipleParams]);

  const clearAllFilters = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  return {
    searchParams,
    page,
    limit,
    query,
    getParam,
    setParam,
    setMultipleParams,
    setPage,
    setQuery,
    clearAllFilters,
  };
}
