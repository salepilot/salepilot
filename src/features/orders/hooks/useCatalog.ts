import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { useRBAC } from '@/shared/entitlements';
import { useListViewMode } from '@/shared/hooks';
import { CATALOG_PRODUCT_STATUS, CATALOG_URL_PARAMS } from '../api/catalog.constants';
import { useCatalogProducts, useCatalogTaxonomy } from '../api/useCatalogApi';

const catalogUrlSchema = z.object({
  q: z.string().max(180).optional(),
  status: z.union([
    z.literal(''),
    z.enum([
      CATALOG_PRODUCT_STATUS.draft,
      CATALOG_PRODUCT_STATUS.active,
      CATALOG_PRODUCT_STATUS.archived,
    ]),
  ]).optional(),
  categoryId: z.string().max(100).optional(),
  collectionId: z.string().max(100).optional(),
  view: z.enum(['cards', 'table']).optional(),
});

const FILTER_PARAMS = [
  CATALOG_URL_PARAMS.search,
  CATALOG_URL_PARAMS.status,
  CATALOG_URL_PARAMS.categoryId,
  CATALOG_URL_PARAMS.collectionId,
];

export const useCatalog = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawFilters = {
    q: searchParams.get(CATALOG_URL_PARAMS.search) ?? undefined,
    status: searchParams.get(CATALOG_URL_PARAMS.status) ?? undefined,
    categoryId: searchParams.get(CATALOG_URL_PARAMS.categoryId) ?? undefined,
    collectionId: searchParams.get(CATALOG_URL_PARAMS.collectionId) ?? undefined,
    view: searchParams.get(CATALOG_URL_PARAMS.view) ?? undefined,
  };
  const [viewMode, rememberViewMode] = useListViewMode('catalog', searchParams.get(CATALOG_URL_PARAMS.view), 'cards');
  const parsedFilters = catalogUrlSchema.safeParse(rawFilters);
  const filtersInvalid = !parsedFilters.success;
  const values = parsedFilters.success ? parsedFilters.data : {};
  const filters = useMemo(() => ({
    search: values.q ?? '',
    status: values.status ?? '',
    categoryId: values.categoryId ?? '',
    collectionId: values.collectionId ?? '',
  }), [values.categoryId, values.collectionId, values.q, values.status]);
  const productsQuery = useCatalogProducts(filters);
  const taxonomyQuery = useCatalogTaxonomy();
  const products = productsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const total = productsQuery.data?.pages[0]?.total ?? 0;
  const { role, checkPermission } = useRBAC();

  const updateParam = (key: string, value: string) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });
  };

  return {
    filters,
    filtersInvalid,
    hasFilters: Boolean(filters.search || filters.status || filters.categoryId || filters.collectionId),
    searchTerm: filters.search,
    setSearchTerm: (value: string) => updateParam(CATALOG_URL_PARAMS.search, value),
    setStatusFilter: (value: string) => updateParam(CATALOG_URL_PARAMS.status, value),
    setCategoryFilter: (value: string) => updateParam(CATALOG_URL_PARAMS.categoryId, value),
    setCollectionFilter: (value: string) => updateParam(CATALOG_URL_PARAMS.collectionId, value),
    clearFilters: () => {
      setSearchParams((previous) => {
        const next = new URLSearchParams(previous);
        FILTER_PARAMS.forEach((key) => next.delete(key));
        return next;
      }, { replace: true });
    },
    /** La dirección manda (enlace compartido); si no, la última vista elegida y, sin ninguna, tarjetas. */
    viewMode,
    setViewMode: (value: 'cards' | 'table') => {
      rememberViewMode(value);
      updateParam(CATALOG_URL_PARAMS.view, value === 'cards' ? '' : value);
    },
    products,
    total,
    categories: taxonomyQuery.data?.categories ?? [],
    collections: taxonomyQuery.data?.collections ?? [],
    isLoading: productsQuery.isLoading || taxonomyQuery.isLoading,
    isError: productsQuery.isError || taxonomyQuery.isError,
    error: productsQuery.error ?? taxonomyQuery.error,
    retry: () => {
      void productsQuery.refetch();
      void taxonomyQuery.refetch();
    },
    hasNextPage: productsQuery.hasNextPage,
    isFetchingNextPage: productsQuery.isFetchingNextPage,
    fetchNextPage: productsQuery.fetchNextPage,
    role,
    canEdit: checkPermission('edit_catalog').allowed,
    canDelete: checkPermission('delete_product').allowed,
  };
};
