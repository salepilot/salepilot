import { formatCurrencyCOP, formatDate, useTranslation } from '@/shared/i18n';
import { LOCALE } from '@/shared/i18n/format.constants';
import type { Coupon } from './promotions.constants';

/** Porcentaje con el formato del idioma («10 %», «12,5 %»; hasta 2 decimales); el monto fijo, en pesos («$5.000», «$5.000,50»). */
export const formatCouponDiscount = (coupon: Pick<Coupon, 'kind' | 'value'>): string =>
  coupon.kind === 'percent'
    ? new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 2 }).format(coupon.value / 100)
    : formatCurrencyCOP(coupon.value);

/** Textos derivados del cupón (usos, vigencia, mínimo) con el catálogo i18n y fechas en America/Bogota. */
export const useCouponFormat = () => {
  const { t } = useTranslation();

  const uses = (coupon: Pick<Coupon, 'redemptionsCount' | 'maxRedemptions'>): string =>
    coupon.maxRedemptions === null
      ? t('promotions.uses.unlimited', { count: coupon.redemptionsCount })
      : t('promotions.uses.of', { count: coupon.redemptionsCount, max: coupon.maxRedemptions });

  const validity = (coupon: Pick<Coupon, 'startsAt' | 'endsAt'>): string => {
    if (coupon.startsAt && coupon.endsAt) {
      return t('promotions.validity.range', { from: formatDate(coupon.startsAt), to: formatDate(coupon.endsAt) });
    }
    if (coupon.startsAt) return t('promotions.validity.from', { date: formatDate(coupon.startsAt) });
    if (coupon.endsAt) return t('promotions.validity.until', { date: formatDate(coupon.endsAt) });
    return t('promotions.validity.always');
  };

  const minimum = (coupon: Pick<Coupon, 'minSubtotalCop'>): string =>
    coupon.minSubtotalCop === null
      ? t('promotions.noMinimum')
      : t('promotions.minimum', { amount: formatCurrencyCOP(coupon.minSubtotalCop) });

  return { uses, validity, minimum };
};
