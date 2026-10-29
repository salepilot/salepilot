import React from 'react';
import { Money } from '../../../commerce/types';

interface OrderSummaryProps {
  subtotal: Money;
  shipping: Money;
  total: Money;
}

export const OrderSummary: React.FC<OrderSummaryProps> = ({ subtotal, shipping, total }) => {
  return (
    <div className="border rounded-lg p-4 flex flex-col gap-2">
      <h3 className="font-bold">Resumen del pedido</h3>
      <div className="flex justify-between"><span>Subtotal</span><span>{subtotal.formatted}</span></div>
      <div className="flex justify-between"><span>Envío</span><span>{shipping.formatted}</span></div>
      <div className="flex justify-between font-bold border-t pt-2"><span>Total</span><span>{total.formatted}</span></div>
    </div>
  );
};
