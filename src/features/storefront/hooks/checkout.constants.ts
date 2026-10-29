/** Parámetro de URL con el que la pasarela devuelve el id del pedido. */
export const ORDER_ID_PARAM = 'orderId';

/** Nombres de los campos del checkout (identificadores de formulario, no texto visible). */
export const CHECKOUT_FIELD_NAMES = {
  deliveryOptionId: 'deliveryOptionId',
  paymentMethodKind: 'paymentMethodKind',
} as const;
