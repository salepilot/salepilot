import React, { forwardRef } from 'react';
import { Icon } from '../../atoms/Icon';
import { Variant } from '../../../commerce/types';
import { useTranslation } from '@/shared/i18n';
import { CHECK_MARK } from './symbols.constants';
import { VARIANT_SELECTOR_NAME } from './variantSelector.constants';
import { RESPONSIVE_GRID } from '../../responsive.constants';

interface VariantSelectorProps {
  variants: Variant[];
  onSelect: (variantId: string) => void;
  selectedVariantId?: string | undefined;
  hasError?: boolean | undefined;
  errorMessage?: string | undefined;
  className?: string | undefined;
}

export const VariantSelector = forwardRef<HTMLDivElement, VariantSelectorProps>(({
  variants,
  onSelect,
  selectedVariantId,
  hasError,
  errorMessage,
  className = '',
}, ref) => {
  const { t } = useTranslation();
  if (!variants || variants.length === 0) return null;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`flex flex-col gap-3 p-3 rounded-xl transition-all ${
        hasError ? 'ring-2 ring-[var(--color-danger)] bg-[var(--color-danger-bg)]/50' : ''
      } ${className}`}
      role="group"
      aria-labelledby="variant-selector-label"
    >
      <div className="flex items-center justify-between">
        <span id="variant-selector-label" className="text-sm font-semibold text-[var(--color-text)]">
          {t('storefront.ui.selectOption')} <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
        </span>
        {selectedVariantId && (
          <span className="text-xs text-[var(--color-primary)] font-medium">
            {variants.find((v) => v.id === selectedVariantId)?.name}
          </span>
        )}
      </div>

      <div className={RESPONSIVE_GRID.options}>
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
              className={`p-3 rounded-xl border text-left text-sm font-medium transition-all min-h-[52px] flex flex-col justify-between focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] ${
                isSelected
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
                  : isOutOfStock
                  ? 'border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-subtle)] cursor-not-allowed opacity-60'
                  : 'border-[var(--color-border)] hover:border-[var(--color-border)] text-[var(--color-text)] bg-[var(--color-surface)]'
              }`}
            >
              <div className="flex justify-between items-center w-full gap-1">
                <span className="truncate">{variant.name}</span>
                {isSelected && <span className="text-[var(--color-primary)] font-bold text-xs">{CHECK_MARK}</span>}
              </div>
              
              <div className="flex items-center justify-between text-xs mt-1 w-full">
                {variant.price && variant.price.formatted ? (
                  <span className={isSelected ? 'text-[var(--color-primary)] font-semibold' : 'text-[var(--color-text-muted)]'}>
                    {variant.price.formatted}
                  </span>
                ) : null}
                {isOutOfStock && (
                  <>
                    <span className="text-xs text-[var(--color-danger)] font-bold uppercase tracking-wider">{t('storefront.ui.outOfStock')}</span>
                    <span className="sr-only">{t('storefront.ui.unavailableOption')}</span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {hasError && errorMessage && (
        <p className="text-xs font-semibold text-[var(--color-danger)] flex items-center gap-1" role="alert">
          <Icon name="TriangleAlert" size={16} /> {errorMessage}
        </p>
      )}
    </div>
  );
});

VariantSelector.displayName = VARIANT_SELECTOR_NAME;
