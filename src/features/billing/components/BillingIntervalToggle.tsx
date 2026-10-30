import React from 'react';
import { Badge, SegmentedControl } from '@/shared/ui';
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
  const options = INTERVAL_OPTIONS.map((option) => ({
    value: option.value,
    label: t(option.label),
    adornment:
      option.value === INTERVAL.year && annualDiscountPercent > 0 ? (
        <Badge variant="success">{t('billing.interval.save', { percent: annualDiscountPercent })}</Badge>
      ) : undefined,
  }));

  return <SegmentedControl options={options} value={value} onChange={onChange} label={t('billing.interval.label')} />;
};
