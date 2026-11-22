import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { catalogKeys } from './catalog.keys';
import {
  CATALOG_EMPTY_RESPONSE_ERROR,
  CATALOG_IMAGE_FORM_FIELD,
  CATALOG_PAGE_SIZE,
} from './catalog.constants';
import type { CatalogProduct } from '@/shared/api';
import type {
  CatalogBulkUpdate,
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
            ...(filters.search ? { q: filters.search } : {}),
            ...(filters.status ? { status: filters.status } : {}),
            ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
            ...(filters.collectionId ? { collectionId: filters.collectionId } : {}),
            ...(pageParam ? { cursor: pageParam } : {}),
            limit: CATALOG_PAGE_SIZE,
          },
        },
      });
      if (!data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });

export const useCatalogProduct = (id: string | undefined) =>
  useQuery<CatalogProduct, Error>({
    queryKey: catalogKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      const { data } = await apiClient.GET('/catalog/products/{id}', { params: { path: { id } } });
      if (!data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return data;
    },
    enabled: Boolean(id),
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

export const useInvalidateCatalog = () => {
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

/**
 * Sube una imagen del catálogo. Se llama al guardar el producto (no al elegir el archivo); devuelve la URL definitiva
 * y las dimensiones. Un archivo inválido responde 422 `invalid_file`.
 */
export const useUploadCatalogImage = () =>
  useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append(CATALOG_IMAGE_FORM_FIELD, file);
      const { data } = await apiClient.POST('/catalog/products/images', {
        body: { file: '' },
        bodySerializer: () => form,
      });
      if (!data) throw new Error(CATALOG_EMPTY_RESPONSE_ERROR);
      return data;
    },
  });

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

