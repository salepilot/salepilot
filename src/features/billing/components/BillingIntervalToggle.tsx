import React from 'react';
import { Badge } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { BillingInterval } from '../api/mappers';
import { INTERVAL, INTERVAL_OPTIONS } from '../api/billing.constants';

interface BillingIntervalToggleProps {
  value: BillingInterval;
  onChange: (value: BillingInterval) => void;
  /** Descuento por pagar el año por adelantado, tal como lo entrega el servidor. */
  annualDiscountPercent: number;
}

export const BillingIntervalToggle: React.FC<BillingIntervalToggleProps> = ({ value, onChange, annualDiscountPercent }) => {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={t('billing.interval.label')} className="inline-flex p-1 gap-1 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
      {INTERVAL_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={`min-h-11 px-4 rounded-lg text-sm font-semibold inline-flex items-center gap-2 ${
              selected ? 'bg-[var(--color-primary)] text-[var(--color-text-inverse)]' : 'text-[var(--color-text)]'
            }`}
          >
            {t(option.label)}
            {option.value === INTERVAL.year && annualDiscountPercent > 0 && (
              <Badge variant="success">{t('billing.interval.save', { percent: annualDiscountPercent })}</Badge>
            )}
          </button>
        );
      })}
    </div>
  );
};
