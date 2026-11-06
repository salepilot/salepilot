import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { storeSettingsKeys } from './queryKeys';
import { EMPTY_RESPONSE_ERROR } from './storeSettings.constants';

export type StorePurchaseRules = components['schemas']['StorePurchaseRules'];

/** Reglas de compra (envío gratis y pedido mínimo) que define el propietario. */
export const usePurchaseRules = () =>
  useQuery({
    queryKey: storeSettingsKeys.purchaseRules,
    queryFn: async (): Promise<StorePurchaseRules> => {
      const { data } = await apiClient.GET('/store-settings/purchase-rules');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
  });

export const useSavePurchaseRules = () => {
  const queryClient = useQueryClient();
  return useMutation<StorePurchaseRules, Error, StorePurchaseRules>({
    mutationFn: async (body) => {
      const { data } = await apiClient.PUT('/store-settings/purchase-rules', { body });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(storeSettingsKeys.purchaseRules, data);
    },
  });
};
