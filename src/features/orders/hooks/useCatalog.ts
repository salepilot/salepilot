/* eslint-disable i18next/no-literal-string */
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { useRBAC } from '@/shared/entitlements';
import { usePersistentSelection } from '@/shared/hooks';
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

export const useCatalog = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [savedViewMode, setSavedViewMode] = usePersistentSelection(
    'salepilot.ui.catalog.view',
    ['cards', 'table'],
    'cards',
  );
  const rawFilters = {
    q: searchParams.get(CATALOG_URL_PARAMS.search) ?? undefined,
    status: searchParams.get(CATALOG_URL_PARAMS.status) ?? undefined,
    categoryId: searchParams.get(CATALOG_URL_PARAMS.categoryId) ?? undefined,
    collectionId: searchParams.get(CATALOG_URL_PARAMS.collectionId) ?? undefined,
    view: searchParams.get(CATALOG_URL_PARAMS.view) ?? undefined,
  };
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
    searchTerm: filters.search,
    setSearchTerm: (value: string) => updateParam(CATALOG_URL_PARAMS.search, value),
    setStatusFilter: (value: string) => updateParam(CATALOG_URL_PARAMS.status, value),
    setCategoryFilter: (value: string) => updateParam(CATALOG_URL_PARAMS.categoryId, value),
    setCollectionFilter: (value: string) => updateParam(CATALOG_URL_PARAMS.collectionId, value),
    viewMode: values.view ?? savedViewMode,
    setViewMode: (value: 'cards' | 'table') => {
      setSavedViewMode(value);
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
