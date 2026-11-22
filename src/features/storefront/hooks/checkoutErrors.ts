import { ApiError } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';

const CODE_MESSAGES: Record<string, TranslationKey> = {
  stock_exhausted: 'storefront.checkout.codeStockExhausted',
  price_changed: 'storefront.checkout.codePriceChanged',
  no_coverage: 'storefront.checkout.codeNoCoverage',
  payment_rejected: 'storefront.checkout.codePaymentRejected',
  gateway_timeout: 'storefront.checkout.codeGatewayTimeout',
  checkout_incomplete: 'storefront.checkout.codeIncomplete',
  terms_not_accepted: 'storefront.checkout.codeTermsRequired',
  data_consent_required: 'storefront.checkout.codeDataConsentRequired',
  policies_changed: 'storefront.checkout.codePoliciesChanged',
  coupon_invalid: 'storefront.checkout.codeCouponInvalid',
};

/** Clave i18n del mensaje para el cliente según el código de error del servidor. */
export const checkoutErrorKey = (error: unknown): TranslationKey => {
  if (error instanceof ApiError) {
    const key = CODE_MESSAGES[error.code];
    if (key) return key;
  }
  return 'storefront.checkout.initErrorDesc';
};

/** Errores que se arreglan volviendo al carrito (stock o precio cambiado). */
export const isCartConflict = (error: unknown): boolean =>
  error instanceof ApiError && (error.code === 'stock_exhausted' || error.code === 'price_changed');
