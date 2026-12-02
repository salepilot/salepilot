import React from 'react';

import { useTranslation } from '../../i18n/index';
import { CLOSE_SYMBOL } from './symbols.constants';

interface FilterChipProps {
  label: string;
  onRemove: () => void;
}

export const FilterChip: React.FC<FilterChipProps> = ({ label, onRemove }) => {
  const { t } = useTranslation();
  return (
  <span className="flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-surface-subtle)] rounded-full px-3 py-1 text-sm text-[var(--color-text)]">
    {label}
    <button
      type="button"
      onClick={onRemove}
      aria-label={t('storefront.filters.removeFilter', { label })}
      className="ml-1 min-h-[24px] min-w-[24px] text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
    >
      <span aria-hidden="true">{CLOSE_SYMBOL}</span>
    </button>
  </span>
  );
};
