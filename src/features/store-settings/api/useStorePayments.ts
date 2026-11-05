import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { storeSettingsKeys } from './queryKeys';
import { EMPTY_RESPONSE_ERROR } from './storeSettings.constants';

export type StorePaymentSettings = components['schemas']['StorePaymentSettings'];
export type StorePaymentProvider = components['schemas']['StorePaymentProvider'];
export type PaymentProviderId = components['schemas']['PaymentProviderId'];
export type WompiCredentialsInput = components['schemas']['WompiCredentialsInput'];
export type StoreManualPayments = components['schemas']['StoreManualPayments'];

export const useStorePayments = () =>
  useQuery({
    queryKey: storeSettingsKeys.payments,
    queryFn: async (): Promise<StorePaymentSettings> => {
      const { data } = await apiClient.GET('/store-settings/payments');
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
  });

/**
 * Cambiar un método de pago puede mover el requisito «método de pago» (o despublicar la tienda):
 * se invalida también «Mi tienda» para que el resumen y el estado reflejen lo que decide el servidor.
 */
const usePaymentsInvalidation = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: storeSettingsKeys.all });
};

const replaceProvider = (current: StorePaymentSettings | undefined, next: StorePaymentProvider): StorePaymentSettings | undefined =>
  current
    ? { ...current, providers: current.providers.map((provider) => (provider.provider === next.provider ? next : provider)) }
    : current;

/** Las llaves se envían una vez; la respuesta solo trae la pista enmascarada y el estado. */
export const useSaveWompiCredentials = () => {
  const queryClient = useQueryClient();
  const invalidate = usePaymentsInvalidation();
  return useMutation<StorePaymentProvider, Error, WompiCredentialsInput>({
    mutationFn: async (body) => {
      const { data } = await apiClient.PUT('/store-settings/payments/wompi', { body });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData<StorePaymentSettings>(storeSettingsKeys.payments, (current) => replaceProvider(current, data));
      void invalidate();
    },
  });
};

export const useConnectMercadoPago = () =>
  useMutation<string, Error, void>({
    mutationFn: async () => {
      const { data } = await apiClient.POST('/store-settings/payments/mercadopago/connect-sessions', {});
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data.authorizationUrl;
    },
  });

export const useVerifyPaymentProvider = () => {
  const queryClient = useQueryClient();
  return useMutation<StorePaymentProvider, Error, PaymentProviderId>({
    mutationFn: async (provider) => {
      const { data } = await apiClient.POST('/store-settings/payments/{provider}/verify', { params: { path: { provider } } });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData<StorePaymentSettings>(storeSettingsKeys.payments, (current) => replaceProvider(current, data));
    },
  });
};

export const useDisconnectPaymentProvider = () => {
  const queryClient = useQueryClient();
  const invalidate = usePaymentsInvalidation();
  return useMutation<StorePaymentSettings, Error, PaymentProviderId>({
    mutationFn: async (provider) => {
      const { data } = await apiClient.DELETE('/store-settings/payments/{provider}', { params: { path: { provider } } });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(storeSettingsKeys.payments, data);
      void invalidate();
    },
  });
};

export const useSaveManualPayments = () => {
  const queryClient = useQueryClient();
  const invalidate = usePaymentsInvalidation();
  return useMutation<StorePaymentSettings, Error, StoreManualPayments>({
    mutationFn: async (body) => {
      const { data } = await apiClient.PUT('/store-settings/payments/manual', { body });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(storeSettingsKeys.payments, data);
      void invalidate();
    },
  });
};
