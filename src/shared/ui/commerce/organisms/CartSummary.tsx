import React from 'react';
import { Money } from '../../../commerce/types';
import { Button } from '../../atoms/Button';

interface CartSummaryProps {
  subtotal: Money;
  total: Money;
  onCheckout: () => void;
}

export const CartSummary: React.FC<CartSummaryProps> = ({ subtotal, total, onCheckout }) => {
  return (
    <div className="border rounded-lg p-4 flex flex-col gap-4">
      <h2 className="font-bold text-lg">Resumen de compra</h2>
      <div className="flex justify-between">
        <span>Subtotal</span>
        <span>{subtotal.formatted}</span>
      </div>
      <div className="flex justify-between font-bold text-lg border-t pt-2">
        <span>Total</span>
        <span>{total.formatted}</span>
      </div>
      <Button onClick={onCheckout} className="w-full">Finalizar compra</Button>
    </div>
  );
};
