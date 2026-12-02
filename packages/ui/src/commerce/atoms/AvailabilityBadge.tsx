import React from 'react';
import { Badge } from '../../atoms/Badge';
import { useTranslation } from '../../i18n/index';

export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'on_order';

interface AvailabilityBadgeProps {
  status: AvailabilityStatus;
  quantity?: number;
  /** Texto visible cuando la pantalla usa una redacción propia (por ejemplo «Disponible» en la ficha). */
  label?: string;
  /** Oculta el punto de color en contextos donde compite con otros indicadores. */
  showDot?: boolean;
  className?: string;
}

const BADGE_VARIANT: Record<AvailabilityStatus, 'success' | 'warning' | 'danger' | 'info'> = {
  in_stock: 'success',
  low_stock: 'warning',
  out_of_stock: 'danger',
  on_order: 'info',
};

const DOT_COLOR: Record<AvailabilityStatus, string> = {
  in_stock: 'bg-[var(--color-success)]',
  low_stock: 'bg-[var(--color-warning)]',
  out_of_stock: 'bg-[var(--color-danger)]',
  on_order: 'bg-[var(--color-info)]',
};

/** Estado de disponibilidad de un producto o variante con la semántica visual del Design System. */
export const AvailabilityBadge: React.FC<AvailabilityBadgeProps> = ({
  status,
  quantity = 0,
  label,
  showDot = true,
  className = '',
}) => {
  const { t } = useTranslation();

  const text = label ?? (
    status === 'in_stock'
      ? t('storefront.ui.inStock')
      : status === 'low_stock'
        ? t('storefront.ui.lowStock', { quantity })
        : status === 'out_of_stock'
          ? t('storefront.ui.outOfStock')
          : t('storefront.ui.onOrder')
  );

  return (
    <Badge variant={BADGE_VARIANT[status]} className={className}>
      {showDot && <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${DOT_COLOR[status]}`} />}
      {text}
    </Badge>
  );
};
