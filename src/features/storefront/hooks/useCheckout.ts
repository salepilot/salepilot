import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@/shared/api';
import { usePreviewMode } from '@/shared/commerce/previewMode';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { t } from '@/shared/i18n';
import { checkoutKeys } from './queryKeys';

const INIT_CHECKOUT_ERROR = 'checkout_init_failed';

type CheckoutDraft = components['schemas']['CheckoutDraft'];

export interface CheckoutUpdate {
  contact?: { fullName: string; email: string; phone: string };
  shippingAddress?: { addressLine: string; city: string; department: string };
  deliveryOptionId?: string;
  paymentMethodKind?: 'hosted_redirect' | 'cash_on_delivery' | 'bank_transfer' | 'cash_voucher';
  acceptTerms?: boolean;
  acceptDataProcessing?: boolean;
  policiesVersion?: number;
}

/** Crea el checkout desde el carrito (puerto de la UI: la página no llama a la API). */
export const useStartCheckout = () => {
  const isPreview = usePreviewMode();
  return useMutation({
    mutationFn: async (cartId: string) => {
      if (isPreview) throw new Error(t('storefront.preview.purchaseDisabled'));
      const { data, error } = await api.POST('/store/checkouts', { body: { cartId } });
      if (error || !data) throw error ?? new Error(INIT_CHECKOUT_ERROR);
      return data;
    },
  });
};

export const useCheckout = (checkoutId: string) => {
  const queryClient = useQueryClient();

  const deliveryQuery = useQuery({
    queryKey: checkoutKeys.delivery(checkoutId),
    queryFn: async () => {
      const { data } = await api.GET('/store/checkouts/{id}/delivery-options', { params: { path: { id: checkoutId } } });
      return data?.items ?? [];
    },
    enabled: !!checkoutId,
  });

  const paymentQuery = useQuery({
    queryKey: checkoutKeys.payment(checkoutId),
    queryFn: async () => {
      const { data } = await api.GET('/store/checkouts/{id}/payment-methods', { params: { path: { id: checkoutId } } });
      return data?.items ?? [];
    },
    enabled: !!checkoutId,
  });

  const updateCheckout = useMutation<CheckoutDraft | undefined, Error, CheckoutUpdate>({
    mutationFn: async (body) => {
      const { data } = await api.PATCH('/store/checkouts/{id}', { params: { path: { id: checkoutId } }, body });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: checkoutKeys.all(checkoutId) }),
  });

  // Mutación aparte para pedir el total al elegir el envío: no debe pisar el envío del formulario.
  const selectDelivery = useMutation<CheckoutDraft | undefined, Error, string>({
    mutationFn: async (deliveryOptionId) => {
      const { data } = await api.PATCH('/store/checkouts/{id}', {
        params: { path: { id: checkoutId } },
        body: { deliveryOptionId },
      });
      return data;
    },
  });

  const completeCheckout = useMutation({
    mutationFn: async ({ idempotencyKey }: { idempotencyKey: string }) => {
      const { data } = await api.POST('/store/checkouts/{id}/complete', {
        params: { path: { id: checkoutId }, header: { 'Idempotency-Key': idempotencyKey } },
      });
      return data;
    },
    // El servidor vacía el carrito al crear el pedido: el encabezado y el carrito lo releen (sin esperar).
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: commerceKeys.cartAll });
    },
  });

  /** Cambia el token del pedido por la sesión corta (cookie httpOnly) con la que se consulta. El token no se guarda. */
  const openOrderSession = useMutation({
    mutationFn: async ({ orderId, token }: { orderId: string; token: string }) => {
      await api.POST('/store/orders/{id}/access-sessions', { params: { path: { id: orderId } }, body: { orderAccessToken: token } });
    },
  });

  return {
    deliveryOptions: deliveryQuery.data,
    isLoadingDelivery: deliveryQuery.isLoading,
    deliveryError: deliveryQuery.error,
    refetchDelivery: deliveryQuery.refetch,
    paymentMethods: paymentQuery.data,
    isLoadingPayment: paymentQuery.isLoading,
    paymentError: paymentQuery.error,
    refetchPayment: paymentQuery.refetch,
    updateCheckout,
    selectDelivery,
    completeCheckout,
    openOrderSession,
  };
};
