import React from 'react';
import { TextLink } from '../../atoms/TextLink';
import { useTranslation } from '@/shared/i18n';
import { MoneyText } from '../../molecules/MoneyText';
import type { Cart } from '../../../commerce/types';

interface CheckoutSummaryProps {
  cart: Cart;
  /** Costo del envío elegido; null mientras no se elige método de envío. */
  shippingCostCop: number | null;
  /** Total calculado por el servidor (productos + envío); null si aún no se conoce. */
  totalCop: number | null;
  deliveryEta?: string | undefined;
  withdrawalHref?: string | undefined;
  /** Prefijo para el id del título cuando hay una copia móvil y otra de escritorio en el DOM. */
  idPrefix?: string;
  /** Sin tarjeta propia: para anidarlo en el resumen plegable de móvil. */
  flat?: boolean;
}

/** Resumen visible durante todo el checkout: nada de cargos ocultos antes de pagar. */
export const CheckoutSummary: React.FC<CheckoutSummaryProps> = ({
  cart,
  shippingCostCop,
  totalCop,
  deliveryEta,
  withdrawalHref,
  idPrefix = 'checkout',
  flat = false,
}) => {
  const { t } = useTranslation();
  const titleId = `${idPrefix}-summary-title`;

  // El front no suma nada: antes de elegir envío se muestra el total del carrito que
  // entrega el servidor; con envío elegido se espera el total del checkout.
  const displayTotal = totalCop ?? (shippingCostCop === null ? cart.totalCop : null);

  return (
    <aside
      aria-labelledby={titleId}
      className={flat ? 'space-y-4 p-4' : 'space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5'}
    >
      <h2 id={titleId} className={flat ? 'sr-only' : 'text-lg font-extrabold text-[var(--color-text)]'}>
        {t('storefront.checkout.summaryTitle')}
      </h2>

      <ul className="divide-y divide-[var(--color-border)]" aria-label={t('storefront.checkout.summaryItems')}>
        {cart.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              <span className="block font-medium text-[var(--color-text)] truncate">{line.productName}</span>
              <span className="block text-xs text-[var(--color-text-muted)]">
                {t('storefront.checkout.summaryQuantity', { count: line.quantity })}
              </span>
            </span>
            <MoneyText amount={line.totalPriceCop} size="sm" className="shrink-0 font-semibold" />
          </li>
        ))}
      </ul>

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-[var(--color-text-muted)]">{t('storefront.checkout.summarySubtotal')}</dt>
          <dd className="font-semibold text-[var(--color-text)]"><MoneyText amount={cart.subtotalCop} size="sm" className="font-semibold" /></dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--color-text-muted)]">{t('storefront.checkout.summaryTaxes')}</dt>
          <dd className="font-semibold text-[var(--color-text)]"><MoneyText amount={cart.taxAmountCop} size="sm" className="font-semibold" /></dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--color-text-muted)]">{t('storefront.checkout.summaryShipping')}</dt>
          <dd className="font-semibold text-[var(--color-text)]">
            {shippingCostCop === null ? (
              <span className="text-xs font-normal text-[var(--color-text-muted)]">
                {t('storefront.checkout.summaryShippingPending')}
              </span>
            ) : shippingCostCop === 0 ? (
              <span className="text-[var(--color-success-text)]">{t('storefront.checkout.shippingFree')}</span>
            ) : (
              <MoneyText amount={shippingCostCop} size="sm" className="font-semibold" />
            )}
          </dd>
        </div>
      </dl>

      <div className="border-t border-[var(--color-border)] pt-3 flex justify-between items-baseline" aria-live="polite">
        <div>
          <p className="text-base font-bold text-[var(--color-text)]">{t('storefront.checkout.summaryTotal')}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{t('storefront.checkout.summaryTotalNote')}</p>
        </div>
        {displayTotal === null ? (
          <p className="text-sm font-semibold text-[var(--color-text-muted)]">
            {t('storefront.checkout.summaryTotalPending')}
          </p>
        ) : (
          <MoneyText amount={displayTotal} size="xl" className="font-black" />
        )}
      </div>

      {deliveryEta && (
        <p className="text-sm font-medium text-[var(--color-text)]">
          {t('storefront.checkout.deliveryEta', { eta: deliveryEta })}
        </p>
      )}

      {withdrawalHref && (
        <p className="text-xs text-[var(--color-text-muted)]">
          {t('storefront.checkout.withdrawalNotice')}{' '}
          <TextLink href={withdrawalHref} underline="always">
            {t('storefront.checkout.withdrawalLink')}
          </TextLink>
        </p>
      )}
    </aside>
  );
};
