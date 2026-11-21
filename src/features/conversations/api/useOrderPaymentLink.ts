import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { contactOrdersKey, conversationKeys } from './queryKeys';

type OrderPaymentLink = components['schemas']['OrderPaymentLink'];

export const EMPTY_PAYMENT_LINK_ERROR = 'empty_payment_link';

export interface OrderPaymentLinkInput {
  orderId: string;
  contactId: string;
  conversationId: string;
}

/**
 * Genera el enlace de pago de un pedido desde el chat. El servidor devuelve la URL y el pedido
 * actualizado; al confirmarse el pago emite `payment_changed` en la conversación, así que también
 * se refrescan los mensajes para que el aviso aparezca sin recargar.
 */
export const useOrderPaymentLink = () => {
  const queryClient = useQueryClient();

  return useMutation<OrderPaymentLink, Error, OrderPaymentLinkInput>({
    mutationFn: async ({ orderId }) => {
      const { data } = await apiClient.POST('/orders/{id}/payment-link', { params: { path: { id: orderId } } });
      if (!data) throw new Error(EMPTY_PAYMENT_LINK_ERROR);
      return data;
    },
    onSuccess: (_link, { contactId, conversationId }) => {
      void queryClient.invalidateQueries({ queryKey: contactOrdersKey(contactId) });
      void queryClient.invalidateQueries({ queryKey: conversationKeys.messages(conversationId) });
    },
  });
};
