import React from 'react';
import { CartLine as CartLineType } from '../../../commerce/types';
import { Price } from '../atoms/Price';
import { QuantityStepper } from '../molecules/QuantityStepper';

interface CartLinesProps {
  lines: CartLineType[];
  onQuantityChange: (lineId: string, quantity: number) => void;
  onRemove: (lineId: string) => void;
}

export const CartLines: React.FC<CartLinesProps> = ({ lines, onQuantityChange, onRemove }) => {
  return (
    <div className="flex flex-col gap-4">
      {lines.map(line => (
        <div key={line.id} className="flex justify-between items-center border-b pb-2">
          <div>
            <p className="font-medium">{line.productId}</p> {/* placeholder for name */}
            <Price currentPrice={line.price} />
          </div>
          <div className="flex items-center gap-4">
            <QuantityStepper quantity={line.quantity} onChange={(q) => onQuantityChange(line.id, q)} />
            <button onClick={() => onRemove(line.id)} className="text-red-500 text-sm">Eliminar</button>
          </div>
        </div>
      ))}
    </div>
  );
};
