import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag, X, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Money } from '@/shared/commerce/types';
import { Button } from '@/shared/ui/atoms/Button';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';

interface MiniCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  addedItem?: {
    name: string;
    imageUrl?: string;
    variantName?: string;
    quantity: number;
    price: Money;
  } | null;
  cartTotal?: Money;
  totalItemsCount?: number;
}

export const MiniCartDrawer: React.FC<MiniCartDrawerProps> = ({
  isOpen,
  onClose,
  addedItem,
  cartTotal,
  totalItemsCount = 0,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={t('storefront.cart.addedConfirmation')}
    >
      <div className="w-full max-w-md bg-[var(--color-surface)] h-full shadow-2xl flex flex-col p-6 animate-slide-left overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-4 mb-4">
            <div className="flex items-center gap-2 text-[var(--color-success-text)] font-bold text-lg" role="status" aria-live="polite">
            <CheckCircle2 className="w-6 h-6 text-[var(--color-success-text)] shrink-0" />
            <span>{t('auth.addedToCart')}</span>
          </div>
          <button
            ref={closeButtonRef}
            onClick={onClose}
            aria-label={t('storefront.cart.closeConfirmation')}
            className="p-2 text-[var(--color-text-muted)] hover:text-[var(--color-text)] rounded-lg hover:bg-[var(--color-surface-subtle)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Added Product Preview */}
        {addedItem && (
          <div className="bg-[var(--color-surface-subtle)] border rounded-2xl p-4 flex gap-4 mb-6">
            {addedItem.imageUrl ? (
              <img
                src={addedItem.imageUrl}
                alt={addedItem.name}
                className="w-20 h-20 object-cover rounded-xl border bg-[var(--color-surface)] shrink-0"
              />
            ) : (
              <div className="w-20 h-20 bg-[var(--color-border)] rounded-xl flex items-center justify-center shrink-0">
                <ShoppingBag className="w-8 h-8 text-[var(--color-text-subtle)]" />
              </div>
            )}

            <div className="flex flex-col justify-between flex-1 min-w-0">
              <div>
                <h4 className="font-semibold text-[var(--color-text)] text-sm truncate">{addedItem.name}</h4>
                {addedItem.variantName && (
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{t('auth.cartOption', { option: addedItem.variantName })}</p>
                )}
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{t('auth.cartQuantity', { quantity: addedItem.quantity })}</p>
              </div>
              <p className="font-bold text-[var(--color-primary)] text-sm">{addedItem.price.formatted}</p>
            </div>
          </div>
        )}

        {/* Cart Total Summary */}
        <div className="mt-auto border-t pt-4 space-y-4">
          <div className="flex justify-between items-center text-sm">
            <span className="text-[var(--color-text-muted)]">{t(totalItemsCount === 1 ? 'auth.cartTotalItems_one' : 'auth.cartTotalItems_other', { count: totalItemsCount })}</span>
            <span className="font-bold text-lg text-[var(--color-text)]">
              {cartTotal ? cartTotal.formatted : formatCurrencyCOP(0)}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                onClose();
                navigate(storePath.cart());
              }}
              className="w-full flex items-center justify-center gap-2 text-base font-semibold py-3"
            >
              <span>{t('auth.viewCart')}</span>
              <ArrowRight className="w-5 h-5" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              onClick={onClose}
              className="w-full text-[var(--color-text)] py-3"
            >
              {t('auth.keepShopping')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
