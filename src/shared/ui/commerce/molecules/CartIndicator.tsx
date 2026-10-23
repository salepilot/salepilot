import React from 'react';
import { ShoppingCart } from 'lucide-react';

interface CartIndicatorProps {
  count: number;
}

export const CartIndicator: React.FC<CartIndicatorProps> = ({ count }) => {
  return (
    <div className="relative p-2 text-gray-700 hover:text-blue-600 transition-colors" aria-label="Carrito de compras">
      <ShoppingCart className="w-6 h-6" />
      <span
        aria-live="polite"
        className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white translate-x-1 -translate-y-1"
      >
        {count}
      </span>
      <span className="sr-only">{count} productos en el carrito</span>
    </div>
  );
};
