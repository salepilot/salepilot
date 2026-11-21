import { CART_ERROR_CODES } from '../hooks/store.constants';
import { readErrorInfo } from '../hooks/errorInfo';

/** Causa de un fallo al tocar el carrito; decide el aviso y su texto (R10-TI-09). */
export type CartErrorKind = 'stock' | 'price' | 'network' | 'server' | 'generic';

const STOCK_CODES: readonly string[] = [CART_ERROR_CODES.outOfStock, 'stock_exhausted'];

/** El `code` manda sobre el estado HTTP: un 409 de precio no es falta de stock. */
export const classifyCartError = (error: unknown): CartErrorKind => {
  const { status, code } = readErrorInfo(error);
  if (code === CART_ERROR_CODES.priceChanged) return 'price';
  if (code !== undefined && STOCK_CODES.includes(code)) return 'stock';
  if (status === 409) return 'stock';
  if (status === undefined) return 'network';
  if (status >= 500) return 'server';
  return 'generic';
};
