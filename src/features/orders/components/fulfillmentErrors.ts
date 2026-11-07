import { ApiError } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';
import { FULFILLMENT_ERROR_CODES } from '../api/orders.constants';

type Kind = 'shipment' | 'invoice';

/**
 * Mensaje fijo según el código del servidor: nunca se muestra el texto crudo de un proveedor externo.
 * El motivo exacto lo ve la persona en el proveedor; aquí se le dice qué revisar.
 */
export const fulfillmentErrorKey = (kind: Kind, error: unknown): TranslationKey => {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'ordersUi.fulfillment.errors.forbidden';
    if (error.code === FULFILLMENT_ERROR_CODES.notConnected) return 'ordersUi.fulfillment.errors.notConnected';
    if (error.code === FULFILLMENT_ERROR_CODES.notEligible) return `ordersUi.${kind}.errors.notEligible`;
    if (error.code === FULFILLMENT_ERROR_CODES.shipmentExists || error.code === FULFILLMENT_ERROR_CODES.invoiceExists) {
      return `ordersUi.${kind}.errors.exists`;
    }
    if (error.code === FULFILLMENT_ERROR_CODES.shipmentRejected || error.code === FULFILLMENT_ERROR_CODES.invoiceRejected) {
      return `ordersUi.${kind}.errors.rejected`;
    }
    if (error.status === 402) return 'ordersUi.fulfillment.errors.plan';
  }
  return `ordersUi.${kind}.errors.generic`;
};

/** Solo se abren enlaces https del proveedor; cualquier otra cosa no se renderiza como enlace. */
export const safeHttpsUrl = (value: string | undefined): string | undefined => {
  if (!value) return undefined;
  try {
    return new URL(value).protocol === 'https:' ? value : undefined;
  } catch {
    return undefined;
  }
};
