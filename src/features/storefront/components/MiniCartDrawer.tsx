import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag, X, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Money } from '@/shared/commerce/types';
import { Button } from '@/shared/ui/atoms/Button';
import { useTranslation } from '@/shared/i18n';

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
      aria-label="Confirmación de producto agregado al carrito"
    >
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col p-6 animate-slide-left overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-4 mb-4">
            <div className="flex items-center gap-2 text-green-700 font-bold text-lg" role="status" aria-live="polite">
            <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
            <span>{t('auth.addedToCart')}</span>
          </div>
          <button
            ref={closeButtonRef}
            onClick={onClose}
            aria-label="Cerrar confirmación"
            className="p-2 text-gray-500 hover:text-gray-800 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Added Product Preview */}
        {addedItem && (
          <div className="bg-gray-50 border rounded-2xl p-4 flex gap-4 mb-6">
            {addedItem.imageUrl ? (
              <img
                src={addedItem.imageUrl}
                alt={addedItem.name}
                className="w-20 h-20 object-cover rounded-xl border bg-white shrink-0"
              />
            ) : (
              <div className="w-20 h-20 bg-gray-200 rounded-xl flex items-center justify-center shrink-0">
                <ShoppingBag className="w-8 h-8 text-gray-400" />
              </div>
            )}

            <div className="flex flex-col justify-between flex-1 min-w-0">
              <div>
                <h4 className="font-semibold text-gray-900 text-sm truncate">{addedItem.name}</h4>
                {addedItem.variantName && (
                  <p className="text-xs text-gray-500 mt-0.5">{t('auth.cartOption', { option: addedItem.variantName })}</p>
                )}
                <p className="text-xs text-gray-500 mt-0.5">{t('auth.cartQuantity', { quantity: addedItem.quantity })}</p>
              </div>
              <p className="font-bold text-blue-600 text-sm">{addedItem.price.formatted}</p>
            </div>
          </div>
        )}

        {/* Cart Total Summary */}
        <div className="mt-auto border-t pt-4 space-y-4">
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-600">{t('auth.cartTotalItems', { count: totalItemsCount })}</span>
            <span className="font-bold text-lg text-gray-900">
              {cartTotal ? cartTotal.formatted : '$ 0'}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                onClose();
                navigate('/cart');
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
              className="w-full text-gray-700 py-3"
            >
              {t('auth.keepShopping')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
