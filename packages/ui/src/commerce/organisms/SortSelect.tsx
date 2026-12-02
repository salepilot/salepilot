import React, { useId } from 'react';
import { Select } from '../../atoms/Select';
import { useTranslation } from '../../i18n/index';
import type { TranslationKey } from '../../i18n/types';
import { SORT_KEYS } from './sort.constants';

const SORT_OPTIONS: { value: string; label: TranslationKey }[] = [
  { value: SORT_KEYS.popular, label: 'storefront.sort.popular' },
  { value: SORT_KEYS.newest, label: 'storefront.sort.newest' },
  { value: SORT_KEYS.priceAsc, label: 'storefront.sort.priceAsc' },
  { value: SORT_KEYS.priceDesc, label: 'storefront.sort.priceDesc' },
];

interface SortSelectProps {
  value: string;
  onChange: (value: string) => void;
}

export const SortSelect: React.FC<SortSelectProps> = ({ value, onChange }) => {
  const { t } = useTranslation();
  const selectId = useId();
  const options = SORT_OPTIONS.map(({ value: optionValue, label }) => ({ value: optionValue, label: t(label) }));

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={selectId} className="text-sm text-[var(--color-text-muted)] whitespace-nowrap">{t('storefront.sort.label')}</label>
      <Select
        id={selectId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={options}
        className="w-48"
      />
    </div>
  );
};
