import { ApiError } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';
import { HTTP_STATUS, REFUND_ERROR_CODES } from '../api/payments.constants';

/**
 * Mensaje fijo según el código del servidor: nunca se muestra el texto crudo de la pasarela ni del servidor. El motivo exacto
 * lo ve la persona en el panel de su pasarela; aquí se le dice qué hacer.
 */
export const refundErrorKey = (error: unknown): TranslationKey => {
  if (error instanceof ApiError) {
    if (error.code === REFUND_ERROR_CODES.exceedsBalance) return 'ordersUi.refund.errors.exceedsBalance';
    if (error.code === REFUND_ERROR_CODES.rejected) return 'ordersUi.refund.errors.rejected';
    if (error.code === REFUND_ERROR_CODES.notRefundable) return 'ordersUi.refund.errors.notRefundable';
    if (error.code === REFUND_ERROR_CODES.limitReached) return 'ordersUi.refund.errors.limitReached';
    if (error.code === REFUND_ERROR_CODES.keyReused) return 'ordersUi.refund.errors.keyReused';
    if (error.code === REFUND_ERROR_CODES.notConfigured) return 'ordersUi.refund.errors.notConfigured';
    if (error.status === HTTP_STATUS.tooManyRequests) return 'ordersUi.refund.errors.rateLimited';
    if (error.status === HTTP_STATUS.forbidden) return 'ordersUi.refund.errors.forbidden';
    if (error.status === HTTP_STATUS.paymentRequired) return 'ordersUi.refund.errors.plan';
  }
  return 'ordersUi.refund.errors.generic';
};

/**
 * Cuando la petición no llegó a una respuesta clara del servidor (sin red, tiempo agotado o un fallo 5xx, incluido el 502 de la
 * pasarela) no se sabe si el reembolso se aplicó. En ese caso NO se genera una clave nueva ni se pide al usuario reintentar a ciegas:
 * se conserva la clave (un reintento idéntico no devuelve dos veces) y se le manda a revisar el historial.
 */
export const isAmbiguousFailure = (error: unknown): boolean => !(error instanceof ApiError) || error.status >= HTTP_STATUS.serverError;
