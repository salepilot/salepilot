import React from 'react';
import { Icon } from '../../atoms/Icon';
import { storePath } from '@/shared/navigation';
import { useNavigate } from 'react-router-dom';
import { Money } from '../../../commerce/types';
import { Button } from '../../atoms/Button';
import { ProductImage } from '../atoms/ProductImage';
import { Sheet } from '../../organisms/Sheet';
import { useTranslation } from '@/shared/i18n';
import { CURRENCY } from '@/shared/i18n/format.constants';
import { MoneyText } from '../../molecules/MoneyText';

interface AddedCartItem {
  name: string;
  imageUrl?: string | undefined;
  variantName?: string | undefined;
  quantity: number;
  price: Money;
}

interface MiniCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  addedItem?: AddedCartItem | null | undefined;
  cartTotal?: Money | undefined;
  totalItemsCount?: number | undefined;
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
          <Icon size="lg" name="CircleCheck" className="shrink-0" />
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
                <Icon size="xl" name="ShoppingBag" className="text-[var(--color-text-subtle)]" />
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
              <p className="font-bold text-[var(--color-primary)]">
                <MoneyText amount={addedItem.price.amount} currency={addedItem.price.currency} size="sm" className="font-bold" />
              </p>
            </div>
          </div>
        )}

        <div className="mt-auto pt-4 space-y-4">
          <div className="flex justify-between items-center text-sm">
            <span className="text-[var(--color-text-muted)]">
              {t(totalItemsCount === 1 ? 'auth.cartTotalItems_one' : 'auth.cartTotalItems_other', { count: totalItemsCount })}
            </span>
            <span className="font-bold text-[var(--color-text)]">
              <MoneyText
                amount={cartTotal?.amount ?? 0}
                currency={cartTotal?.currency ?? CURRENCY}
                size="lg"
                className="font-bold"
              />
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
              <Icon name="ArrowRight" size={20} />
            </Button>

            <Button variant="outline" size="lg" onClick={onClose} className="w-full"><Icon name="ShoppingBag" size="sm" />
              {t('auth.keepShopping')}
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
};
