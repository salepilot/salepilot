import React from 'react';
import { Sheet } from '../../organisms/Sheet';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';
import { FilterChip } from '../atoms/FilterChip';
import { useTranslation } from '../../i18n/index';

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
  const hasActiveFilters = Object.values(activeFilters).some((values) => values.length > 0);
  const content = (
    <div className="flex flex-col gap-6">
      {/* Polite live region for announcing filter result count changes */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {resultsCount === 1 ? t('storefront.filters.announceOne') : t('storefront.filters.announceMany', { count: resultsCount })}
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(activeFilters).flatMap(([key, values]) => {
          const facet = facets.find((candidate) => candidate.key === key);
          return values.map((val) => {
            const optionLabel = facet?.options.find((option) => option.value === val)?.label ?? val;
            return (
              <FilterChip
                key={`${key}-${val}`}
                label={`${facet?.name ?? key}: ${optionLabel}`}
                onRemove={() => onFilterChange(key, val)}
              />
            );
          });
        })}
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
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={onClearFilters}>
              <Icon name="FunnelX" size={14} />
              <span>{t('storefront.filters.clearAll')}</span>
            </Button>
          )}
        </div>
        {content}
      </aside>

      {/* Mobile/tablet View: filtros desplegables en una hoja */}
      <div className="lg:hidden">
        <Sheet isOpen={isOpen} onClose={onClose} title={t('storefront.filters.title')}>
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-y-auto scroll-thin">{content}</div>
            <div className="mt-auto pt-4">
              <Button className="w-full" onClick={onClose}><Icon name="Check" size="sm" />
                {t('storefront.filters.showResults', { count: resultsCount })}
              </Button>
              {hasActiveFilters && (
                <Button variant="ghost" fullWidth onClick={onClearFilters}>
                  <Icon name="FunnelX" size={16} />
                  <span>{t('storefront.catalog.clearFilters')}</span>
                </Button>
              )}
            </div>
          </div>
        </Sheet>
      </div>
    </>
  );
};
