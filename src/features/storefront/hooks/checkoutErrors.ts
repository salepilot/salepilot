import { ApiError } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';

const CODE_MESSAGES: Record<string, TranslationKey> = {
  stock_exhausted: 'storefront.checkout.codeStockExhausted',
  out_of_stock: 'storefront.checkout.codeStockExhausted',
  insufficient_stock: 'storefront.checkout.codeStockExhausted',
  product_unavailable: 'storefront.checkout.codeStockExhausted',
  too_many_pending_orders: 'storefront.checkout.codeTooManyPending',
  rate_limit_exceeded: 'storefront.checkout.codeRateLimited',
  price_changed: 'storefront.checkout.codePriceChanged',
  shipping_changed: 'storefront.checkout.codeShippingChanged',
  no_coverage: 'storefront.checkout.codeNoCoverage',
  payment_rejected: 'storefront.checkout.codePaymentRejected',
  gateway_timeout: 'storefront.checkout.codeGatewayTimeout',
  checkout_incomplete: 'storefront.checkout.codeIncomplete',
  terms_not_accepted: 'storefront.checkout.codeTermsRequired',
  data_consent_required: 'storefront.checkout.codeDataConsentRequired',
  policies_changed: 'storefront.checkout.codePoliciesChanged',
};

/** Clave i18n del mensaje para el cliente según el código de error del servidor. */
export const checkoutErrorKey = (error: unknown): TranslationKey => {
  if (error instanceof ApiError) {
    const key = CODE_MESSAGES[error.code];
    if (key) return key;
  }
  return 'storefront.checkout.initErrorDesc';
};

const CART_CONFLICT_CODES: ReadonlySet<string> = new Set(['stock_exhausted', 'out_of_stock', 'insufficient_stock', 'product_unavailable', 'price_changed']);

/** Errores que se arreglan volviendo al carrito (stock o precio cambiado). */
export const isCartConflict = (error: unknown): boolean => error instanceof ApiError && CART_CONFLICT_CODES.has(error.code);
