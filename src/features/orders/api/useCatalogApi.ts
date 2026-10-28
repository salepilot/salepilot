import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { apiClient, type CatalogProductInput } from '@/shared/api';
import { catalogKeys } from './catalog.keys';
import {
  CATALOG_CSV_EXPORT_ERROR,
  CATALOG_EMPTY_RESPONSE_ERROR,
  CATALOG_PAGE_SIZE,
} from './catalog.constants';
import type {
  CatalogBulkUpdate,
  CatalogImportResult,
  CatalogInventoryAdjustment,
  CatalogProductFilters,
  CatalogProductsPage,
  CatalogTaxonomy,
  SaveCatalogProduct,
} from './catalog.types';

export const useCatalogProducts = (filters: CatalogProductFilters) =>
  useInfiniteQuery<CatalogProductsPage, Error, InfiniteData<CatalogProductsPage>, ReturnType<typeof catalogKeys.list>, string | null>({
    queryKey: catalogKeys.list(filters),
    initialPageParam: null,
    queryFn: async ({ pageParam }): Promise<CatalogProductsPage> => {
      const { data } = await apiClient.GET('/catalog/products', {
        params: {
          query: {
            q: filters.search || undefined,
            status: filters.status || undefined,
            categoryId: filters.categoryId || undefined,
            collectionId: filters.collectionId || undefined,
            cursor: pageParam ?? undefined,
            limit: CATALOG_PAGE_SIZE,
          },
        },
      });
      if (!data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

export const useCatalogTaxonomy = () =>
  useQuery({
    queryKey: catalogKeys.taxonomy(),
    queryFn: async (): Promise<CatalogTaxonomy> => {
      const { data } = await apiClient.GET('/catalog/products/taxonomy');
      if (!data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return data;
    },
  });

const useInvalidateCatalog = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: catalogKeys.all });
};

export const useSaveCatalogProduct = () => {
  const invalidateCatalog = useInvalidateCatalog();
  return useMutation({
    mutationFn: async ({ id, product }: SaveCatalogProduct) => {
      const result = id
        ? await apiClient.PATCH('/catalog/products/{id}', { params: { path: { id } }, body: product })
        : await apiClient.POST('/catalog/products', { body: product });
      if (!result.data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return result.data;
    },
    onSettled: invalidateCatalog,
  });
};

export const useDeleteCatalogProduct = () => {
  const invalidateCatalog = useInvalidateCatalog();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.DELETE('/catalog/products/{id}', { params: { path: { id } } });
    },
    onSettled: invalidateCatalog,
  });
};

export const useBulkUpdateCatalogProducts = () => {
  const invalidateCatalog = useInvalidateCatalog();
  return useMutation({
    mutationFn: async (input: CatalogBulkUpdate) => {
      const { data } = await apiClient.POST('/catalog/products/bulk', { body: input });
      if (!data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSettled: invalidateCatalog,
  });
};

export const useAdjustCatalogInventory = () => {
  const invalidateCatalog = useInvalidateCatalog();
  return useMutation({
    mutationFn: async (input: CatalogInventoryAdjustment) => {
      const { id, ...body } = input;
      const { data } = await apiClient.POST('/catalog/products/{id}/inventory-adjustments', {
        params: { path: { id } },
        body,
      });
      if (!data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSettled: invalidateCatalog,
  });
};

export const useImportCatalogProducts = () => {
  const invalidateCatalog = useInvalidateCatalog();
  return useMutation({
    mutationFn: async (items: CatalogProductInput[]): Promise<CatalogImportResult> => {
      const { data } = await apiClient.POST('/catalog/products/import', { body: { items } });
      if (!data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSettled: invalidateCatalog,
  });
};

export const useExportCatalogProducts = () =>
  useMutation({
    mutationFn: async (filters: CatalogProductFilters): Promise<string> => {
      const { data } = await apiClient.GET('/catalog/products/export', {
        parseAs: 'text',
        params: {
          query: {
            q: filters.search || undefined,
            status: filters.status || undefined,
            categoryId: filters.categoryId || undefined,
            collectionId: filters.collectionId || undefined,
          },
        },
      });
      if (data === undefined) throw new Error(CATALOG_CSV_EXPORT_ERROR);
      return data;
    },
  });
