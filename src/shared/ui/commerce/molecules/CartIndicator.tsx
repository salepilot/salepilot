import React from 'react';
import { ShoppingCart } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';

interface CartIndicatorProps {
  count: number;
}

export const CartIndicator: React.FC<CartIndicatorProps> = ({ count }) => {
  const { t } = useTranslation();
  const status = count === 1 ? t('storefront.header.cartStatusOne') : t('storefront.header.cartStatusMany', { count });
  return (
    <div className="relative p-2 text-[var(--color-text)] hover:text-[var(--color-primary)] transition-colors" aria-label={t('storefront.ui.cartIndicator')}>
      <ShoppingCart aria-hidden="true" className="w-6 h-6" />
      <span
        aria-live="polite"
        className="absolute top-0 right-0 bg-[var(--color-primary)] text-[var(--color-primary-contrast)] text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-[var(--color-surface)] translate-x-1 -translate-y-1"
      >
        {count}
      </span>
      <span className="sr-only">{status}</span>
    </div>
  );
};
