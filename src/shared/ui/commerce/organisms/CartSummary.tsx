import React from 'react';
import { Icon } from '../../atoms/Icon';
import { Money } from '../../../commerce/types';
import { Button } from '../../atoms/Button';
import { MoneyText } from '../../molecules/MoneyText';
import { useTranslation } from '@/shared/i18n';

interface CartSummaryProps {
  subtotal: Money;
  total: Money;
  /** Del contrato (`StoreConfig.taxIncluded`): solo cuando el servidor lo declara `true` se afirma «impuestos incluidos». */
  taxIncluded?: boolean;
  shippingText?: string;
  onCheckout: () => void;
  isProcessing?: boolean;
  /** Si existe, el botón de pago queda deshabilitado y este texto explica por qué (por ejemplo, pedido mínimo). */
  checkoutBlockedReason?: string | undefined;
  /** Descuento del cupón; la línea «Descuento» solo se muestra si es mayor que 0. El total que llega ya lo descuenta. */
  discountCop?: number | undefined;
  /** Código del cupón aplicado: acompaña a la línea de descuento. */
  couponCode?: string | null | undefined;
  /** Zona del cupón (el campo o el cupón aplicado), bajo el título. La resuelve la pantalla. */
  couponSlot?: React.ReactNode;
  /** Aviso cuando el servidor quitó el cupón tras un cambio del carrito. La región `role="status"` existe siempre para que se anuncie. */
  couponNotice?: string | null | undefined;
  /** `inline`: dentro del flujo y sin botón de pago (móvil, donde la barra fija lleva la acción). */
  variant?: 'aside' | 'inline';
}

export const CartSummary: React.FC<CartSummaryProps> = ({
  subtotal,
  total,
  taxIncluded = false,
  shippingText,
  onCheckout,
  isProcessing = false,
  checkoutBlockedReason,
  discountCop = 0,
  couponCode = null,
  couponSlot,
  couponNotice = null,
  variant = 'aside',
}) => {
  const { t } = useTranslation();
  const blockedId = React.useId();
  return (
    <div className={`bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 shadow-xs flex flex-col gap-6 ${variant === 'aside' ? 'sticky top-24' : ''}`}>
      <h2 className="flex items-center gap-2 pb-4 text-xl font-extrabold text-[var(--color-text)]">
        <Icon name="ShoppingCart" className="text-[var(--color-primary)]" />
        <span>{t('storefront.cart.summaryTitle')}</span>
      </h2>

      {couponSlot}
      <div role="status" className="empty:-mt-6">
        {couponNotice && (
          <p className="rounded-xl bg-[var(--color-info-bg)] p-3 text-sm font-medium text-[var(--color-info-text)]">{couponNotice}</p>
        )}
      </div>

      <div className="space-y-3 text-sm">
        <div className="flex justify-between items-center text-[var(--color-text-muted)]">
          <span>{t('storefront.cart.subtotal')}</span>
          <MoneyText amount={subtotal.amount} mode="exact" size="md" className="font-semibold text-[var(--color-text)]" />
        </div>

        {discountCop > 0 && (
          <div className="flex justify-between items-center gap-3 text-[var(--color-text-muted)]">
            <span className="min-w-0 break-words">
              {couponCode ? t('storefront.cart.coupon.discountLineWithCode', { code: couponCode }) : t('storefront.cart.coupon.discountLine')}
            </span>
            <span className="shrink-0 font-semibold text-[var(--color-success-text)]">
              <span aria-hidden="true">{t('storefront.cart.coupon.minusSign')}</span>
              <MoneyText amount={discountCop} mode="exact" size="md" className="font-semibold" />
            </span>
          </div>
        )}

        <div className="flex justify-between items-center text-[var(--color-text-muted)]">
          <span>{t('storefront.cart.shippingLabel')}</span>
          <span className="text-xs font-medium text-[var(--color-text-muted)] italic">{shippingText ?? t('storefront.cart.shippingAtCheckout')}</span>
        </div>

        {taxIncluded && (
          <div className="flex justify-between items-center text-xs text-[var(--color-text-muted)] pt-1">
            <span>{t('storefront.cart.taxesLabel')}</span>
            <span className="font-medium text-[var(--color-success-text)] bg-[var(--color-success-bg)] px-2 py-0.5 rounded-full">
              {t('storefront.cart.taxesIncludedTag')}
            </span>
          </div>
        )}
      </div>

      <div className="flex justify-between items-baseline pt-4">
        <div className="flex flex-col">
          <span className="text-base font-bold text-[var(--color-text)]">{t('storefront.cart.totalToPay')}</span>
          {taxIncluded && <span className="text-xs text-[var(--color-text-muted)]">{t('storefront.cart.taxesIncludedNote')}</span>}
        </div>
        <MoneyText amount={total.amount} mode="exact" size="xl" className="font-black text-[var(--color-primary)] tracking-tight" />
      </div>

      {/* Checkout Action Button: en el flujo (móvil) la barra fija lleva el pago y aquí solo queda el motivo del bloqueo */}
      <div className={variant === 'aside' ? 'pt-2' : ''}>
        {variant === 'aside' && (
          <Button
            variant="primary"
            size="lg"
            onClick={onCheckout}
            disabled={isProcessing || Boolean(checkoutBlockedReason)}
            aria-busy={isProcessing}
            {...(checkoutBlockedReason ? { 'aria-describedby': blockedId } : {})}
            className="w-full py-4 text-base font-bold flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all"
          >
            <span>{t('storefront.cart.checkout')}</span>
            <Icon name="ArrowRight" size={20} />
          </Button>
        )}
        {checkoutBlockedReason && (
          <p id={blockedId} className={`text-xs text-[var(--color-text-muted)] ${variant === 'aside' ? 'mt-2' : ''}`}>
            {checkoutBlockedReason}
          </p>
        )}
      </div>
    </div>
  );
};
