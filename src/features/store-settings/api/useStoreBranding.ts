import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, getBrandingBaseUrl, type components } from '@/shared/api';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { storeBrandingKeys } from './queryKeys';
import { EMPTY_RESPONSE_ERROR } from './storeSettings.constants';

export type StoreBranding = components['schemas']['StoreBranding'];
export type StoreBrandingTokens = components['schemas']['StoreBrandingTokens'];
export type StoreBrandingUpdate = components['schemas']['StoreBrandingUpdate'];
export type BrandingTypography = StoreBrandingTokens['typography'];

/** Tokens de diseño de la tienda; `storeId` es el identificador del tenant activo. */
export const useStoreBranding = (storeId: string | null) =>
  useQuery({
    queryKey: storeBrandingKeys.all(storeId ?? ''),
    enabled: storeId !== null,
    queryFn: async (): Promise<StoreBranding> => {
      if (!storeId) throw new Error(EMPTY_RESPONSE_ERROR);
      const { data } = await apiClient.GET('/stores/{store_id}/branding', {
        params: { path: { store_id: storeId } },
        baseUrl: getBrandingBaseUrl(),
      });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
  });

/**
 * Guarda los tokens de diseño. La respuesta trae la versión nueva y, al invalidar la
 * configuración pública, la tienda refleja el cambio sin recargar la página.
 */
export const useSaveStoreBranding = (storeId: string) => {
  const queryClient = useQueryClient();
  return useMutation<StoreBranding, Error, StoreBrandingUpdate>({
    mutationFn: async (body) => {
      const { data } = await apiClient.PUT('/stores/{store_id}/branding', {
        params: { path: { store_id: storeId } },
        baseUrl: getBrandingBaseUrl(),
        body,
      });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(storeBrandingKeys.all(storeId), data);
      void queryClient.invalidateQueries({ queryKey: commerceKeys.storeConfigAll });
    },
  });
};
