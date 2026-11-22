import React, { useId } from 'react';
import { useTranslation } from '@/shared/i18n';
import { MoneyText } from '../../molecules/MoneyText';

export interface OrderSummaryItem {
  id: string;
  name: string;
  quantity: number;
  totalPriceCop: number;
}

export interface OrderSummaryAddress {
  addressLine: string;
  city: string;
  department: string;
}

interface OrderSummaryProps {
  items: readonly OrderSummaryItem[];
  taxAmountCop: number;
  shippingCostCop: number;
  /** Descuento de cupón ya aplicado al total; la línea solo se muestra si es mayor que 0. */
  discountCop?: number | undefined;
  couponCode?: string | null | undefined;
  totalCop: number;
  /** Estado del pago ya traducido por la página. */
  paymentStatusLabel: string;
  shippingAddress: OrderSummaryAddress;
  className?: string;
}

/**
 * Resumen del pedido confirmado: productos, impuestos, envío, total, estado del pago
 * y dirección de entrega. Solo muestra los valores que entrega el servidor.
 */
export const OrderSummary: React.FC<OrderSummaryProps> = ({
  items,
  taxAmountCop,
  shippingCostCop,
  discountCop = 0,
  couponCode = null,
  totalCop,
  paymentStatusLabel,
  shippingAddress,
  className = '',
}) => {
  const { t } = useTranslation();
  const itemsTitleId = useId();
  const detailsTitleId = useId();

  return (
    <div className={`space-y-6 ${className}`}>
      <section
        aria-labelledby={itemsTitleId}
        className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3"
      >
        <h2 id={itemsTitleId} className="font-bold text-[var(--color-text)]">
          {t('storefront.checkout.confirmationItems')}
        </h2>
        <ul className="text-sm">
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 py-2">
              <span className="min-w-0 truncate">
                {item.name}{' '}
                <span className="text-[var(--color-text-muted)]">
                  {t('storefront.checkout.summaryQuantity', { count: item.quantity })}
                </span>
              </span>
              <MoneyText amount={item.totalPriceCop} size="sm" className="shrink-0 font-semibold" />
            </li>
          ))}
        </ul>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-[var(--color-text-muted)]">{t('storefront.checkout.summaryTaxes')}</dt>
            <dd><MoneyText amount={taxAmountCop} size="sm" /></dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--color-text-muted)]">{t('storefront.checkout.summaryShipping')}</dt>
            <dd><MoneyText amount={shippingCostCop} size="sm" /></dd>
          </div>
          {discountCop > 0 && (
            <div className="flex justify-between gap-3">
              <dt className="min-w-0 break-words text-[var(--color-text-muted)]">
                {couponCode ? t('storefront.cart.coupon.discountLineWithCode', { code: couponCode }) : t('storefront.cart.coupon.discountLine')}
              </dt>
              <dd className="shrink-0 text-[var(--color-success-text)]">
                <span aria-hidden="true">{t('storefront.cart.coupon.minusSign')}</span>
                <MoneyText amount={discountCop} size="sm" />
              </dd>
            </div>
          )}
          <div className="flex justify-between text-base font-bold">
            <dt>{t('storefront.checkout.summaryTotal')}</dt>
            <dd><MoneyText amount={totalCop} size="md" className="font-bold" /></dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby={detailsTitleId}
        className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-2 text-sm"
      >
        <h2 id={detailsTitleId} className="sr-only">
          {t('storefront.checkout.summaryTitle')}
        </h2>
        <p>
          <span className="font-semibold">{t('storefront.checkout.confirmationStatus')}: </span>
          {paymentStatusLabel}
        </p>
        <p>
          <span className="font-semibold">{t('storefront.checkout.confirmationAddress')}: </span>
          {shippingAddress.addressLine}, {shippingAddress.city}, {shippingAddress.department}
        </p>
      </section>
    </div>
  );
};
