import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Plus, Minus } from 'lucide-react';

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
  max = 99,
  onChange,
  disabled = false,
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center border border-[var(--color-border)] rounded-xl bg-[var(--color-surface-subtle)] p-1 w-fit">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, quantity - 1))}
        disabled={disabled || quantity <= min}
        aria-label={t('storefront.ui.decreaseQuantity')}
        className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--color-text)] hover:bg-[var(--color-surface)] disabled:opacity-40 disabled:hover:bg-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
      >
        <Minus aria-hidden="true" className="w-4 h-4" />
      </button>

      <span
        className="w-10 text-center font-bold text-sm text-[var(--color-text)] select-none"
        aria-live="polite"
        aria-label={t('storefront.ui.currentQuantity', { quantity })}
      >
        {quantity}
      </span>

      <button
        type="button"
        onClick={() => onChange(Math.min(max, quantity + 1))}
        disabled={disabled || quantity >= max}
        aria-label={t('storefront.ui.increaseQuantity')}
        className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--color-text)] hover:bg-[var(--color-surface)] disabled:opacity-40 disabled:hover:bg-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
      >
        <Plus aria-hidden="true" className="w-4 h-4" />
      </button>
    </div>
  );
};
