import React from 'react';

import { useTranslation } from '@/shared/i18n';
import { X } from 'lucide-react';
import { Icon } from '../../atoms/Icon';

interface FilterChipProps {
  label: string;
  onRemove: () => void;
}

export const FilterChip: React.FC<FilterChipProps> = ({ label, onRemove }) => {
  const { t } = useTranslation();
  return (
  <span className="flex items-center gap-1 bg-[var(--color-border)] rounded-full px-3 py-1 text-sm">
    {label}
    <button
      type="button"
      onClick={onRemove}
      aria-label={t('storefront.filters.removeFilter', { label })}
      className="ml-1 min-h-[24px] min-w-[24px] text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
    >
      <Icon icon={X} size="xs" aria-hidden="true" />
    </button>
  </span>
  );
};
