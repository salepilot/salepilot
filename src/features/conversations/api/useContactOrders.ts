import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { CONTACT_ORDERS_LIMIT, EMPTY_CONTACT_ORDERS_ERROR, type ContactOrder } from './contactOrders.constants';
import { contactOrdersKey } from './queryKeys';

export interface ContactOrdersResult {
  items: ContactOrder[];
  /** Hay más pedidos de los que se muestran. */
  hasMore: boolean;
}

/** Pedidos más recientes de un contacto (filtro exacto `contactId`, nunca búsqueda por nombre). */
export const useContactOrders = (contactId: string | undefined, enabled: boolean) =>
  useQuery<ContactOrdersResult, Error>({
    queryKey: contactOrdersKey(contactId ?? ''),
    queryFn: async () => {
      if (!contactId) throw new Error(EMPTY_CONTACT_ORDERS_ERROR);
      const { data } = await apiClient.GET('/orders', {
        params: { query: { contactId, limit: CONTACT_ORDERS_LIMIT } },
      });
      if (!data) throw new Error(EMPTY_CONTACT_ORDERS_ERROR);
      return { items: data.items, hasMore: Boolean(data.nextCursor) };
    },
    enabled: enabled && Boolean(contactId),
    // El estado de un pedido cambia fuera del chat: al volver se vuelve a pedir.
    staleTime: 0,
  });
