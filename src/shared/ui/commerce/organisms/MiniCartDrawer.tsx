import React from 'react';
import { storePath } from '@/shared/navigation';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Money } from '../../../commerce/types';
import { Button } from '../../atoms/Button';
import { ProductImage } from '../atoms/ProductImage';
import { Sheet } from '../../organisms/Sheet';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';

interface AddedCartItem {
  name: string;
  imageUrl?: string;
  variantName?: string;
  quantity: number;
  price: Money;
}

interface MiniCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  addedItem?: AddedCartItem | null;
  cartTotal?: Money;
  totalItemsCount?: number;
  /**
   * Permite a la página decidir el destino de «Ver carrito». Sin callback navega
   * al carrito de la tienda.
   */
  onViewCart?: (() => void) | undefined;
}

/**
 * Confirmación de producto agregado en un panel lateral. Usa el `Sheet` nativo
 * (diálogo modal): el foco queda atrapado, `Esc` cierra y no hay overlay propio.
 */
export const MiniCartDrawer: React.FC<MiniCartDrawerProps> = ({
  isOpen,
  onClose,
  addedItem,
  cartTotal,
  totalItemsCount = 0,
  onViewCart,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleViewCart = () => {
    onClose();
    if (onViewCart) {
      onViewCart();
      return;
    }
    navigate(storePath.cart());
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      position="right"
      ariaLabel={t('storefront.cart.addedConfirmation')}
      title={
        <span
          className="flex items-center gap-2 font-bold text-[var(--color-success-text)]"
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 aria-hidden="true" className="w-6 h-6 shrink-0" />
          <span>{t('auth.addedToCart')}</span>
        </span>
      }
    >
      <div className="flex min-h-full flex-col gap-4">
        {addedItem && (
          <div className="bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-2xl p-4 flex gap-4">
            {addedItem.imageUrl ? (
              <ProductImage
                src={addedItem.imageUrl}
                alt={addedItem.name}
                aspectRatio="free"
                className="w-20 h-20 object-cover rounded-xl border bg-[var(--color-surface)] shrink-0"
              />
            ) : (
              <div className="w-20 h-20 bg-[var(--color-border)] rounded-xl flex items-center justify-center shrink-0">
                <ShoppingBag aria-hidden="true" className="w-8 h-8 text-[var(--color-text-subtle)]" />
              </div>
            )}

            <div className="flex flex-col justify-between flex-1 min-w-0">
              <div>
                <h4 className="font-semibold text-[var(--color-text)] text-sm truncate">{addedItem.name}</h4>
                {addedItem.variantName && (
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {t('auth.cartOption', { option: addedItem.variantName })}
                  </p>
                )}
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {t('auth.cartQuantity', { quantity: addedItem.quantity })}
                </p>
              </div>
              <p className="font-bold text-[var(--color-primary)] text-sm">{addedItem.price.formatted}</p>
            </div>
          </div>
        )}

        <div className="mt-auto border-t border-[var(--color-border)] pt-4 space-y-4">
          <div className="flex justify-between items-center text-sm">
            <span className="text-[var(--color-text-muted)]">
              {t(totalItemsCount === 1 ? 'auth.cartTotalItems_one' : 'auth.cartTotalItems_other', { count: totalItemsCount })}
            </span>
            <span className="font-bold text-lg text-[var(--color-text)]">
              {cartTotal ? cartTotal.formatted : formatCurrencyCOP(0)}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              size="lg"
              onClick={handleViewCart}
              className="w-full text-base font-semibold"
            >
              <span>{t('auth.viewCart')}</span>
              <ArrowRight aria-hidden="true" className="w-5 h-5" />
            </Button>

            <Button variant="outline" size="lg" onClick={onClose} className="w-full">
              {t('auth.keepShopping')}
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
};
