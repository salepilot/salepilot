import React from 'react';
import { Sheet } from '../../organisms/Sheet';
import { Button } from '../../atoms/Button';
import { FilterChip } from '../atoms/FilterChip';

interface FilterOption {
  value: string;
  label: string;
  count: number;
}

interface FilterFacet {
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
  const content = (
    <div className="flex flex-col gap-6">
      {/* Polite live region for announcing filter result count changes */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {resultsCount === 1
          ? 'Se encontró 1 resultado con los filtros aplicados'
          : `Se encontraron ${resultsCount} resultados con los filtros aplicados`}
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
          <legend className="font-bold text-gray-900 text-base">{facet.name}</legend>
          <div className="flex flex-col gap-2">
            {facet.options.map((option) => (
              <label
                key={option.value}
                className="flex items-center gap-3 cursor-pointer py-1.5 min-h-[44px] touch-target"
              >
                <input
                  type="checkbox"
                  className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 focus:outline-none focus:ring-2"
                  checked={activeFilters[facet.key]?.includes(option.value) || false}
                  onChange={() => onFilterChange(facet.key, option.value)}
                />
                <span className="flex-1 text-gray-700">{option.label}</span>
                <span className="text-gray-400 text-sm">{option.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );

  return (
    <>
      {/* Desktop View */}
      <aside className="hidden md:flex flex-col gap-8 w-64 shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Filtros</h2>
          <button
            onClick={onClearFilters}
            className="text-sm text-blue-600 hover:underline"
          >
            Limpiar todo
          </button>
        </div>
        {content}
      </aside>

      {/* Mobile View */}
      <div className="md:hidden">
        <Sheet isOpen={isOpen} onClose={onClose} title="Filtros">
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-y-auto">{content}</div>
            <div className="pt-4 mt-auto border-t">
              <Button className="w-full" onClick={onClose}>
                Ver {resultsCount} resultados
              </Button>
              <button
                onClick={onClearFilters}
                className="w-full py-3 text-center text-gray-500 font-medium"
              >
                Limpiar filtros
              </button>
            </div>
          </div>
        </Sheet>
      </div>
    </>
  );
};
