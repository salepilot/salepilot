import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { DEFAULT_SORT, NON_FILTER_PARAMS, SORT_VALUES, STORE_SEARCH_PARAMS, type SortValue } from './store.constants';

const parseSort = (value: string | null): SortValue => SORT_VALUES.find((sort) => sort === value) ?? DEFAULT_SORT;

/** Lee y actualiza orden y filtros del listado desde la URL (la URL es la fuente de verdad). */
export const useListingSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const sort = parseSort(searchParams.get(STORE_SEARCH_PARAMS.sort));
  const q = searchParams.get(STORE_SEARCH_PARAMS.query) ?? '';

  const filters = useMemo(() => {
    const active: Record<string, string[]> = {};
    searchParams.forEach((value, key) => {
      if (NON_FILTER_PARAMS.includes(key)) return;
      (active[key] ??= []).push(value);
    });
    return active;
  }, [searchParams]);

  const setSort = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams);
      params.set(STORE_SEARCH_PARAMS.sort, parseSort(next));
      params.delete(STORE_SEARCH_PARAMS.cursor);
      setSearchParams(params);
    },
    [searchParams, setSearchParams],
  );

  const toggleFilter = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams);
      const existing = params.getAll(key);
      params.delete(key);
      if (existing.includes(value)) {
        existing.filter((current) => current !== value).forEach((current) => params.append(key, current));
      } else {
        [...existing, value].forEach((current) => params.append(key, current));
      }
      params.delete(STORE_SEARCH_PARAMS.cursor);
      setSearchParams(params);
      analytics.track(STORE_EVENTS.filterApplied, { filter_key: key, filter_value: value });
    },
    [searchParams, setSearchParams],
  );

  /** Quita los filtros y conserva la búsqueda y el orden. */
  const clearFilters = useCallback(() => {
    const params = new URLSearchParams();
    if (q) params.set(STORE_SEARCH_PARAMS.query, q);
    params.set(STORE_SEARCH_PARAMS.sort, sort);
    setSearchParams(params);
  }, [q, sort, setSearchParams]);

  return { sort, q, filters, setSort, toggleFilter, clearFilters };
};
