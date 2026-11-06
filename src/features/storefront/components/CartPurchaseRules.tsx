import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { AlertBanner, Icon } from '@/shared/ui';
import { MoneyText } from '@/shared/ui/molecules/MoneyText';
import type { PurchaseRulesStatus } from '../model/purchaseRules';

interface CartPurchaseRulesProps {
  status: PurchaseRulesStatus;
}

/**
 * Lo que las reglas del negocio significan para este carrito: el pedido mínimo (con lo que falta) y el avance hacia
 * el envío gratis. Es información, nunca urgencia: no hay cuentas regresivas ni cupos. Sin reglas no pinta nada.
 */
export const CartPurchaseRules: React.FC<CartPurchaseRulesProps> = ({ status }) => {
  const { t } = useTranslation();
  if (!status.belowMinimum && !status.hasFreeShippingRule) return null;

  return (
    <div className="space-y-3">
      {status.belowMinimum && (
        <AlertBanner variant="warning" title={t('storefront.cart.minimumTitle')}>
          <p className="text-sm">
            {t('storefront.cart.minimumMissing')} <MoneyText amount={status.minimumMissingCop} mode="exact" size="sm" className="font-bold" />
          </p>
        </AlertBanner>
      )}

      {status.hasFreeShippingRule && (
        <section
          aria-label={t('storefront.cart.freeShippingRegion')}
          className="space-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4"
        >
          <p role="status" className="flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-[var(--color-text)]">
            <Icon name="Truck" size={16} className="text-[var(--color-primary)]" />
            {status.hasFreeShipping ? (
              <span>{t('storefront.cart.freeShippingReached')}</span>
            ) : (
              <>
                <span>{t('storefront.cart.freeShippingMissing')}</span>
                <MoneyText amount={status.freeShippingMissingCop} mode="exact" size="sm" className="font-bold" />
              </>
            )}
          </p>
          <div
            role="progressbar"
            aria-label={t('storefront.cart.freeShippingProgress')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={status.freeShippingProgress}
            className="h-2 overflow-hidden rounded-full bg-[var(--color-border)]"
          >
            <div
              className="h-full rounded-full bg-[var(--color-primary)] transition-[width]"
              style={{ width: `${status.freeShippingProgress}%` }}
            />
          </div>
        </section>
      )}
    </div>
  );
};
