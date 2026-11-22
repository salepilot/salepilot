import React from 'react';
import { Icon } from '../../atoms/Icon';
import { IconButton } from '../../molecules/IconButton';
import { useTranslation } from '@/shared/i18n';
import { STOCK_FALLBACK_MAX_QUANTITY } from './quantityStepper.constants';

interface QuantityStepperProps {
  quantity: number;
  min?: number;
  max?: number;
  onChange: (q: number) => void;
  disabled?: boolean;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  quantity,
  min = 1,
  max = STOCK_FALLBACK_MAX_QUANTITY,
  onChange,
  disabled = false,
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center border border-[var(--color-border)] rounded-xl bg-[var(--color-surface-subtle)] p-1 w-fit">
      <IconButton
        onClick={() => onChange(Math.max(min, quantity - 1))}
        disabled={disabled || quantity <= min}
        aria-label={t('storefront.ui.decreaseQuantity')}
        title={t('storefront.ui.decreaseQuantity')}
        variant="ghost"
      >
        <Icon name="Minus" size={16} />
      </IconButton>

      <span aria-hidden="true" className="w-10 text-center font-bold text-sm text-[var(--color-text)] select-none">
        {quantity}
      </span>
      {/* Región viva: anuncia la cantidad nueva al pulsar más o menos (R10-TI-22). */}
      <span role="status" aria-live="polite" className="sr-only">
        {t('storefront.ui.currentQuantity', { quantity })}
      </span>

      <IconButton
        onClick={() => onChange(Math.min(max, quantity + 1))}
        disabled={disabled || quantity >= max}
        aria-label={t('storefront.ui.increaseQuantity')}
        title={t('storefront.ui.increaseQuantity')}
        variant="ghost"
      >
        <Icon name="Plus" size={16} />
      </IconButton>
    </div>
  );
};
