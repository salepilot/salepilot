import React from 'react';
import { Icon } from '../../atoms/Icon';
import { storePath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import { QuantityStepper } from '../molecules/QuantityStepper';
import { ProductImage } from '../atoms/ProductImage';
import { Button } from '../../atoms/Button';
import { IconButton } from '../../molecules/IconButton';
import { mapToMoney } from '@/shared/commerce/mappers';
import { MoneyText } from '../../molecules/MoneyText';
import { STOCK_FALLBACK_MAX_QUANTITY } from '../molecules/quantityStepper.constants';
import { Link } from 'react-router-dom';

export interface CartLineItem {
  id: string;
  productId: string;
  productName?: string | undefined;
  productSlug?: string | undefined;
  imageUrl?: string | undefined;
  variantId?: string | null | undefined;
  variantName?: string | null | undefined;
  quantity: number;
  unitPriceCop?: number | undefined;
  totalPriceCop?: number | undefined;
  stock?: number | undefined;
  price?: { amount: number; formatted: string } | undefined;
}

interface CartLinesProps {
  lines: CartLineItem[];
  onQuantityChange: (lineId: string, quantity: number) => void;
  onRemove: (lineId: string, productId?: string) => void;
  removedItemUndo?: {
    line: CartLineItem;
    onUndo: () => void;
  } | null;
  /** El aviso de deshacer pide pausar su temporizador mientras el puntero o el foco están encima (WCAG 2.2.1). */
  onUndoPause?: (paused: boolean) => void;
}

export const CartLines: React.FC<CartLinesProps> = ({
  lines,
  onQuantityChange,
  onRemove,
  removedItemUndo,
  onUndoPause,
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      {/* Undo Banner if item was recently removed */}
      {removedItemUndo && (
        <div
          role="status"
          aria-live="polite"
          onMouseEnter={() => onUndoPause?.(true)}
          onMouseLeave={() => onUndoPause?.(false)}
          onFocus={() => onUndoPause?.(true)}
          onBlur={() => onUndoPause?.(false)}
          className="bg-[var(--color-surface-subtle)] text-[var(--color-text)] border border-[var(--color-border)] p-4 rounded-2xl flex items-center justify-between gap-3 shadow-lg animate-slide-down"
        >
          <span className="text-sm font-medium">
            {t('storefront.ui.removedProduct', { name: removedItemUndo.line.productName || t('storefront.ui.fallbackProduct') })}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={removedItemUndo.onUndo}
            className="shrink-0 text-[var(--color-text)] underline"
          >
            <Icon name="Undo2" size={16} />
            <span>{t('storefront.ui.undo')}</span>
          </Button>
        </div>
      )}

      {lines.map((line, index) => {
        const unitMoney = line.unitPriceCop ? mapToMoney(line.unitPriceCop) : line.price ? mapToMoney(line.price.amount) : mapToMoney(0);
        const totalMoney = line.totalPriceCop ? mapToMoney(line.totalPriceCop) : mapToMoney(unitMoney.amount * line.quantity);
        const maxStock = line.stock ?? STOCK_FALLBACK_MAX_QUANTITY;
        const productUrl = line.productSlug ? storePath.product(line.productSlug) : '#';

        return (
          <div
            key={line.id || line.productId || `cart-line-${index}`}
            className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between p-4 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl gap-4 hover:shadow-xs transition-shadow"
          >
            {/* Product Image + Details */}
            <div className="flex items-center gap-4 min-w-0 flex-1">
              {line.imageUrl ? (
                <Link to={productUrl} className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]">
                  <ProductImage
                    src={line.imageUrl}
                    alt={line.productName || t('storefront.ui.fallbackProduct')}
                    aspectRatio="free"
                    className="w-20 h-20 object-cover rounded-xl border bg-[var(--color-surface-subtle)]"
                  />
                </Link>
              ) : (
                <div className="w-20 h-20 bg-[var(--color-surface-subtle)] rounded-xl flex items-center justify-center shrink-0 border">
                  <Icon size="xl" name="ShoppingBag" className="text-[var(--color-text-subtle)]" />
                </div>
              )}

              <div className="flex flex-col min-w-0">
                <Link
                  to={productUrl}
                  className="font-bold text-[var(--color-text)] text-base hover:text-[var(--color-primary)] line-clamp-2 break-words transition-colors"
                >
                  {line.productName || line.productId}
                </Link>

                {line.variantName && (
                  <span className="text-xs font-medium text-[var(--color-text-muted)] mt-0.5">
                    {t('storefront.ui.optionLine', { name: line.variantName })}
                  </span>
                )}

                <span className="text-xs text-[var(--color-text-muted)] mt-1 font-semibold">
                  {t('storefront.ui.unitPrice', { price: unitMoney.formatted })}
                </span>
              </div>
            </div>

            {/* Stepper + Subtotal + Delete */}
            <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
              <QuantityStepper
                quantity={line.quantity}
                min={1}
                max={maxStock}
                onChange={(q) => onQuantityChange(line.id, q)}
              />

              <div className="text-right min-w-[90px]">
                <span className="text-xs text-[var(--color-text-muted)] block">{t('storefront.ui.lineTotal')}</span>
                <MoneyText
                  amount={totalMoney.amount}
                  mode="exact"
                  size="lg"
                  className="block font-extrabold text-[var(--color-primary)]"
                />
              </div>

              <IconButton
                onClick={() => onRemove(line.id, line.productId)}
                aria-label={t('storefront.ui.removeFromCart', { name: line.productName || t('storefront.ui.fallbackProduct') })}
                variant="ghost"
                className="text-[var(--color-text-subtle)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
              >
                <Icon name="Trash2" size={20} />
              </IconButton>
            </div>
          </div>
        );
      })}
    </div>
  );
};
