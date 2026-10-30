import React from 'react';
import { Sheet } from '../../organisms/Sheet';
import { Button } from '../../atoms/Button';
import { FilterChip } from '../atoms/FilterChip';
import { useTranslation } from '@/shared/i18n';

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}

export interface FilterFacet {
  name: string;
  key: string;
  options: FilterOption[];
}

interface FiltersPanelProps {
  facets: FilterFacet[];
  activeFilters: Record<string, string[]>;
  onFilterChange: (key: string, value: string) => void;
  onClearFilters: () => void;
  isOpen: boolean;
  onClose: () => void;
  resultsCount: number;
}

export const FiltersPanel: React.FC<FiltersPanelProps> = ({
  facets,
  activeFilters,
  onFilterChange,
  onClearFilters,
  isOpen,
  onClose,
  resultsCount,
}) => {
  const { t } = useTranslation();
  const content = (
    <div className="flex flex-col gap-6">
      {/* Polite live region for announcing filter result count changes */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {resultsCount === 1 ? t('storefront.filters.announceOne') : t('storefront.filters.announceMany', { count: resultsCount })}
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(activeFilters).flatMap(([key, values]) =>
          values.map((val) => (
            <FilterChip
              key={`${key}-${val}`}
              label={`${key}: ${val}`}
              onRemove={() => onFilterChange(key, val)}
            />
          ))
        )}
      </div>

      {facets.map((facet) => (
        <fieldset key={facet.key} className="flex flex-col gap-3 border-none p-0 m-0">
          <legend className="font-bold text-[var(--color-text)] text-base">{facet.name}</legend>
          <div className="flex flex-col gap-2">
            {facet.options.map((option) => (
              <label
                key={option.value}
                className="flex items-center gap-3 cursor-pointer py-1.5 min-h-[44px] touch-target"
              >
                <input
                  type="checkbox"
                  className="w-5 h-5 rounded border-[var(--color-border)] text-[var(--color-primary)] focus:ring-[var(--color-primary)] focus:outline-none focus:ring-2"
                  checked={activeFilters[facet.key]?.includes(option.value) || false}
                  onChange={() => onFilterChange(facet.key, option.value)}
                />
                <span className="flex-1 text-[var(--color-text)]">{option.label}</span>
                <span className="text-[var(--color-text-subtle)] text-sm">{option.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );

  return (
    <>
      {/* Desktop View (desde lg: 1024 px) */}
      <aside className="hidden w-56 shrink-0 flex-col gap-8 lg:flex xl:w-64">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{t('storefront.filters.title')}</h2>
          <button
            onClick={onClearFilters}
            className="text-sm text-[var(--color-primary)] hover:underline"
          >
            {t('storefront.filters.clearAll')}
          </button>
        </div>
        {content}
      </aside>

      {/* Mobile/tablet View: filtros desplegables en una hoja */}
      <div className="lg:hidden">
        <Sheet isOpen={isOpen} onClose={onClose} title={t('storefront.filters.title')}>
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-y-auto scroll-thin">{content}</div>
            <div className="pt-4 mt-auto border-t">
              <Button className="w-full" onClick={onClose}>
                {t('storefront.filters.showResults', { count: resultsCount })}
              </Button>
              <button
                onClick={onClearFilters}
                className="w-full py-3 text-center text-[var(--color-text-muted)] font-medium"
              >
                {t('storefront.catalog.clearFilters')}
              </button>
            </div>
          </div>
        </Sheet>
      </div>
    </>
  );
};
