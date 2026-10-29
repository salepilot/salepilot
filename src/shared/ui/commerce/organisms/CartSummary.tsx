import React from 'react';
import { ShoppingCart, ShieldCheck, ArrowRight } from 'lucide-react';
import { Money } from '../../../commerce/types';
import { Button } from '../../atoms/Button';

interface CartSummaryProps {
  subtotal: Money;
  total: Money;
  taxIncluded?: boolean;
  shippingText?: string;
  onCheckout: () => void;
  isProcessing?: boolean;
}

export const CartSummary: React.FC<CartSummaryProps> = ({
  subtotal,
  total,
  taxIncluded = true,
  shippingText = 'Se calcula en el checkout',
  onCheckout,
  isProcessing = false,
}) => {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs flex flex-col gap-6 sticky top-24">
      <h2 className="font-extrabold text-xl text-gray-900 border-b pb-4 flex items-center gap-2">
        <ShoppingCart className="w-5 h-5 text-blue-600" />
        <span>Resumen de compra</span>
      </h2>

      <div className="space-y-3 text-sm">
        <div className="flex justify-between items-center text-gray-600">
          <span>Subtotal</span>
          <span className="font-semibold text-gray-900">{subtotal.formatted}</span>
        </div>

        <div className="flex justify-between items-center text-gray-600">
          <span>Envío estimado</span>
          <span className="text-xs font-medium text-gray-500 italic">{shippingText}</span>
        </div>

        {taxIncluded && (
          <div className="flex justify-between items-center text-xs text-gray-500 pt-1">
            <span>Impuestos (IVA)</span>
            <span className="font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
              Incluido
            </span>
          </div>
        )}
      </div>

      <div className="border-t pt-4 flex justify-between items-baseline">
        <div className="flex flex-col">
          <span className="text-base font-bold text-gray-900">Total a pagar</span>
          <span className="text-xs text-gray-500">Impuestos incluidos</span>
        </div>
        <span className="text-2xl font-black text-blue-600 tracking-tight">
          {total.formatted}
        </span>
      </div>

      {/* Checkout Action Button */}
      <div className="pt-2">
        <Button
          variant="primary"
          size="lg"
          onClick={onCheckout}
          disabled={isProcessing}
          aria-busy={isProcessing}
          className="w-full py-4 text-base font-bold flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all"
        >
          <span>Ir a pagar</span>
          <ArrowRight className="w-5 h-5" />
        </Button>
      </div>

      <div className="flex items-center justify-center gap-2 text-xs text-gray-500 pt-2 border-t">
        <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
        <span>Compra 100% segura · Derechos del consumidor protegidos</span>
      </div>
    </div>
  );
};
