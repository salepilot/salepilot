/** Rutas internas de Pedidos (identificadores, no texto visible). */
export const ORDERS_PATH = '/orders';
export const orderDetailPath = (id: string): string => `${ORDERS_PATH}/${encodeURIComponent(id)}`;
