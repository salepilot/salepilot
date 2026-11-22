import * as z from 'zod';
import { ApiError, retryAfterOf } from '@/shared/api';
import { isMoneyAmount } from '@/shared/commerce/money';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import type { TranslationKey } from '@/shared/i18n/types';

export const COUPON_CODE_MIN_LENGTH = 3;
export const COUPON_CODE_MAX_LENGTH = 24;
const COUPON_CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Código que escribe el comprador: se recorta y se envía en mayúsculas (el servidor lo compara sin distinguir mayúsculas). */
export const createCouponCodeSchema = (t: Translate) =>
  z
    .string()
    .trim()
    .min(1, t('storefront.cart.coupon.errorRequired'))
    .min(COUPON_CODE_MIN_LENGTH, t('storefront.cart.coupon.errorLength'))
    .max(COUPON_CODE_MAX_LENGTH, t('storefront.cart.coupon.errorLength'))
    .regex(COUPON_CODE_PATTERN, t('storefront.cart.coupon.errorFormat'))
    .transform((code) => code.toUpperCase());

/** Importe del servidor: finito, no negativo y con hasta dos decimales. */
const moneySchema = z.number().refine(isMoneyAmount);

/** Parte del carrito que cambia al aplicar o quitar un cupón (respuesta externa: se valida con Zod). */
export const cartCouponSchema = z.object({
  id: z.string(),
  totalCop: moneySchema,
  discountCop: moneySchema.default(0),
  couponCode: z.string().nullable().default(null),
  couponNotice: z.enum(['minimum_not_met', 'no_longer_valid']).nullable().default(null),
});
export type CartCoupon = z.infer<typeof cartCouponSchema>;

const couponMinimumDetailsSchema = z.object({ minSubtotalCop: z.number(), subtotalCop: z.number().optional() });

export const COUPON_ERROR_CODES = { invalid: 'coupon_invalid', minimumNotMet: 'coupon_minimum_not_met' } as const;

/** Mensaje en español para un fallo al aplicar el cupón: nunca el texto crudo del servidor, ni cuál fue el motivo de un código inválido. */
export const couponApplyErrorMessage = (error: unknown, t: Translate): string => {
  if (error instanceof ApiError) {
    if (error.code === COUPON_ERROR_CODES.invalid) return t('storefront.cart.coupon.errorInvalid');
    if (error.code === COUPON_ERROR_CODES.minimumNotMet) {
      const details = couponMinimumDetailsSchema.safeParse(error.details);
      if (!details.success) return t('storefront.cart.coupon.errorGeneric');
      const min = formatCurrencyCOP(details.data.minSubtotalCop);
      return details.data.subtotalCop === undefined
        ? t('storefront.cart.coupon.errorMinimumShort', { min })
        : t('storefront.cart.coupon.errorMinimum', { min, subtotal: formatCurrencyCOP(details.data.subtotalCop) });
    }
    if (error.status === 429) {
      const seconds = retryAfterOf(error);
      return seconds === undefined
        ? t('storefront.cart.coupon.errorRateLimitedShort')
        : t('storefront.cart.coupon.errorRateLimited', { seconds });
    }
    return t('storefront.cart.coupon.errorGeneric');
  }
  return t('storefront.cart.coupon.errorNetwork');
};
