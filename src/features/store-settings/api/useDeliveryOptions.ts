import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { storeSettingsKeys } from './queryKeys';
import { EMPTY_RESPONSE_ERROR } from './storeSettings.constants';

export type StoreDeliveryOption = components['schemas']['StoreDeliveryOption'];
export type StoreDeliveryOptionsInput = components['schemas']['StoreDeliveryOptionsInput'];

/** Opciones de entrega del negocio (hasta 5). El servidor aplica sobre ellas el envío gratis de las reglas de compra. */
export const useDeliveryOptions = () =>
  useQuery({
    queryKey: storeSettingsKeys.deliveryOptions,
    queryFn: async (): Promise<StoreDeliveryOption[]> => {
      const { data } = await apiClient.GET('/store-settings/delivery-options');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data.items;
    },
  });

export const useSaveDeliveryOptions = () => {
  const queryClient = useQueryClient();
  return useMutation<StoreDeliveryOption[], Error, StoreDeliveryOptionsInput>({
    mutationFn: async (body) => {
      const { data } = await apiClient.PUT('/store-settings/delivery-options', { body });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data.items;
    },
    onSuccess: async (items) => {
      queryClient.setQueryData(storeSettingsKeys.deliveryOptions, items);
      // Publicar exige al menos una opción activa: los requisitos de «Mi tienda» cambian con este guardado.
      await queryClient.invalidateQueries({ queryKey: storeSettingsKeys.all, exact: true });
    },
  });
};
