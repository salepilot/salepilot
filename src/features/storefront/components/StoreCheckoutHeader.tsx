import React from 'react';
import { Link } from 'react-router-dom';
import { storePath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import { APP_CONTAINER_CLASSES } from '@/shared/ui/responsive.constants';
import { Icon } from '@/shared/ui/atoms/Icon';
import { StoreLogo } from '@/shared/ui/commerce/atoms/StoreLogo';
import type { StoreAppearanceImage } from '@/shared/storefront-theme';

interface StoreCheckoutHeaderProps {
  businessName?: string | undefined;
  logo?: StoreAppearanceImage | null | undefined;
  logoFallbackLabel: string;
}

/**
 * Cabecera mínima del checkout: marca, señal de compra segura y vuelta al carrito.
 * Sin buscador, categorías ni promo bar, para no sacar a la persona del pago.
 */
export const StoreCheckoutHeader: React.FC<StoreCheckoutHeaderProps> = ({ businessName, logo, logoFallbackLabel }) => {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]/95 shadow-xs backdrop-blur">
      <div className={`${APP_CONTAINER_CLASSES} flex flex-wrap items-center justify-between gap-2 py-3`}>
        <div className="flex min-w-0 shrink-0 items-center gap-3">
          <StoreLogo businessName={businessName} fallbackLabel={logoFallbackLabel} image={logo} />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)]">
            <Icon name="Lock" size={14} />
            <span>{t('storefront.checkout.secureCheckout')}</span>
          </span>
          <Link
            to={storePath.cart()}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] no-underline hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          >
            <Icon name="ArrowLeft" size={16} />
            <span>{t('storefront.checkout.backToCart')}</span>
          </Link>
        </div>
      </div>
    </header>
  );
};
