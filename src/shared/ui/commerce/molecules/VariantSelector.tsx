import React, { forwardRef } from 'react';
import { Variant } from '../../../commerce/types';
import { Price } from '../atoms/Price';

interface VariantSelectorProps {
  variants: Variant[];
  onSelect: (variantId: string) => void;
  selectedVariantId?: string;
  hasError?: boolean;
  errorMessage?: string;
  className?: string;
}

export const VariantSelector = forwardRef<HTMLDivElement, VariantSelectorProps>(({
  variants,
  onSelect,
  selectedVariantId,
  hasError,
  errorMessage,
  className = '',
}, ref) => {
  if (!variants || variants.length === 0) return null;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`flex flex-col gap-3 p-3 rounded-xl transition-all ${
        hasError ? 'ring-2 ring-red-500 bg-red-50/50' : ''
      } ${className}`}
      role="group"
      aria-labelledby="variant-selector-label"
    >
      <div className="flex items-center justify-between">
        <span id="variant-selector-label" className="text-sm font-semibold text-gray-900">
          Selecciona una opción <span className="text-red-500" aria-hidden="true">*</span>
        </span>
        {selectedVariantId && (
          <span className="text-xs text-blue-600 font-medium">
            {variants.find((v) => v.id === selectedVariantId)?.name}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {variants.map((variant) => {
          const isSelected = selectedVariantId === variant.id;
          const isOutOfStock = variant.stock === 0 || variant.isAvailable === false;

          return (
            <button
              key={variant.id}
              type="button"
              onClick={() => !isOutOfStock && onSelect(variant.id)}
              disabled={isOutOfStock}
              aria-disabled={isOutOfStock}
              aria-pressed={isSelected}
              className={`p-3 rounded-xl border text-left text-sm font-medium transition-all min-h-[52px] flex flex-col justify-between focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                isSelected
                  ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                  : isOutOfStock
                  ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed opacity-60'
                  : 'border-gray-200 hover:border-gray-300 text-gray-800 bg-white'
              }`}
            >
              <div className="flex justify-between items-center w-full gap-1">
                <span className="truncate">{variant.name}</span>
                {isSelected && <span className="text-blue-600 font-bold text-xs">✓</span>}
              </div>
              
              <div className="flex items-center justify-between text-xs mt-1 w-full">
                {variant.price && variant.price.formatted ? (
                  <span className={isSelected ? 'text-blue-700 font-semibold' : 'text-gray-500'}>
                    {variant.price.formatted}
                  </span>
                ) : null}
                {isOutOfStock && (
                  <>
                    <span className="text-[10px] text-red-600 font-bold uppercase tracking-wider">Agotado</span>
                    <span className="sr-only"> - Opción no disponible</span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {hasError && errorMessage && (
        <p className="text-xs font-semibold text-red-600 flex items-center gap-1" role="alert">
          <span>⚠️</span> {errorMessage}
        </p>
      )}
    </div>
  );
});

VariantSelector.displayName = 'VariantSelector';
