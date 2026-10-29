import React from 'react';
import { Trash2, Undo2, ShoppingBag } from 'lucide-react';
import { QuantityStepper } from '../molecules/QuantityStepper';
import { mapToMoney } from '@/shared/commerce/mappers';
import { Link } from 'react-router-dom';

export interface CartLineItem {
  id: string;
  productId: string;
  productName?: string;
  productSlug?: string;
  imageUrl?: string;
  variantId?: string | null;
  variantName?: string | null;
  quantity: number;
  unitPriceCop?: number;
  totalPriceCop?: number;
  stock?: number;
  price?: { amount: number; formatted: string };
}

interface CartLinesProps {
  lines: CartLineItem[];
  onQuantityChange: (lineId: string, quantity: number) => void;
  onRemove: (lineId: string, productId?: string) => void;
  removedItemUndo?: {
    line: CartLineItem;
    onUndo: () => void;
  } | null;
}

export const CartLines: React.FC<CartLinesProps> = ({
  lines,
  onQuantityChange,
  onRemove,
  removedItemUndo,
}) => {
  return (
    <div className="flex flex-col gap-4">
      {/* Undo Banner if item was recently removed */}
      {removedItemUndo && (
        <div
          role="status"
          aria-live="polite"
          className="bg-gray-900 text-white p-4 rounded-2xl flex items-center justify-between shadow-lg animate-slide-down"
        >
          <span className="text-sm font-medium">
            Se eliminó &ldquo;{removedItemUndo.line.productName || 'Producto'}&rdquo; del carrito.
          </span>
          <button
            type="button"
            onClick={removedItemUndo.onUndo}
            className="flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300 underline focus:outline-none focus:ring-2 focus:ring-blue-400 rounded px-2 py-1"
          >
            <Undo2 className="w-4 h-4" />
            <span>Deshacer</span>
          </button>
        </div>
      )}

      {lines.map((line, index) => {
        const unitMoney = line.unitPriceCop ? mapToMoney(line.unitPriceCop) : line.price ? mapToMoney(line.price.amount) : mapToMoney(0);
        const totalMoney = line.totalPriceCop ? mapToMoney(line.totalPriceCop) : mapToMoney(unitMoney.amount * line.quantity);
        const maxStock = line.stock ?? 99;
        const productUrl = line.productSlug ? `/p/${line.productSlug}` : '#';

        return (
          <div
            key={line.id || line.productId || `cart-line-${index}`}
            className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-white border border-gray-200 rounded-2xl gap-4 hover:shadow-xs transition-shadow"
          >
            {/* Product Image + Details */}
            <div className="flex items-center gap-4 min-w-0 flex-1">
              {line.imageUrl ? (
                <Link to={productUrl} className="shrink-0">
                  <img
                    src={line.imageUrl}
                    alt={line.productName || 'Producto'}
                    className="w-20 h-20 object-cover rounded-xl border bg-gray-50"
                  />
                </Link>
              ) : (
                <div className="w-20 h-20 bg-gray-100 rounded-xl flex items-center justify-center shrink-0 border">
                  <ShoppingBag className="w-8 h-8 text-gray-400" />
                </div>
              )}

              <div className="flex flex-col min-w-0">
                <Link
                  to={productUrl}
                  className="font-bold text-gray-900 text-base hover:text-blue-600 truncate transition-colors"
                >
                  {line.productName || line.productId}
                </Link>

                {line.variantName && (
                  <span className="text-xs font-medium text-gray-500 mt-0.5">
                    {`Opción: ${line.variantName}`}
                  </span>
                )}

                <span className="text-xs text-gray-500 mt-1 font-semibold">
                  Precio unitario: {unitMoney.formatted}
                </span>
              </div>
            </div>

            {/* Stepper + Subtotal + Delete */}
            <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto border-t sm:border-t-0 pt-3 sm:pt-0">
              <QuantityStepper
                quantity={line.quantity}
                min={1}
                max={maxStock}
                onChange={(q) => onQuantityChange(line.id, q)}
              />

              <div className="text-right min-w-[90px]">
                <span className="text-xs text-gray-500 block">Total</span>
                <span className="font-extrabold text-blue-600 text-base">
                  {totalMoney.formatted}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onRemove(line.id, line.productId)}
                aria-label={`Eliminar ${line.productName || 'producto'} del carrito`}
                className="p-2.5 text-gray-400 hover:text-red-600 rounded-xl hover:bg-red-50 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
