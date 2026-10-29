import React from 'react';
import { ShoppingCart } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';

interface CartIndicatorProps {
  count: number;
  /** Si se entrega, el indicador es un botón que lleva al carrito. */
  onClick?: () => void;
  className?: string;
}

/**
 * Indicador del carrito con contador visible y estado anunciado a lectores de pantalla.
 * Es un botón con área táctil mínima de 44 px; sin `onClick` sigue siendo solo indicador.
 */
export const CartIndicator: React.FC<CartIndicatorProps> = ({ count, onClick, className = '' }) => {
  const { t } = useTranslation();
  const ariaLabel = count === 1
    ? t('storefront.header.cartAriaOne')
    : t('storefront.header.cartAriaMany', { count });
  const status = count === 1
    ? t('storefront.header.cartStatusOne')
    : t('storefront.header.cartStatusMany', { count });

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`relative inline-flex items-center justify-center min-h-11 min-w-11 p-2 rounded-xl text-[var(--color-text)] hover:text-[var(--color-primary)] hover:bg-[var(--color-surface-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${className}`}
    >
      <ShoppingCart aria-hidden="true" className="w-6 h-6" />
      <span
        aria-hidden="true"
        className="absolute top-0.5 right-0.5 bg-[var(--color-primary)] text-[var(--color-primary-contrast)] text-[10px] font-bold min-w-5 h-5 px-1 rounded-full flex items-center justify-center border-2 border-[var(--color-surface)] translate-x-1 -translate-y-1"
      >
        {count}
      </span>
      <span className="sr-only" aria-live="polite" aria-atomic="true">{status}</span>
    </button>
  );
};
