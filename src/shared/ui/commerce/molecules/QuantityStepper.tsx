import React from 'react';
import { Button } from '../../atoms/Button';

interface QuantityStepperProps {
  quantity: number;
  min?: number;
  max?: number;
  onChange: (q: number) => void;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({ quantity, min = 1, max = 99, onChange }) => {
  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" onClick={() => onChange(Math.max(min, quantity - 1))} disabled={quantity <= min}>-</Button>
      <span className="w-8 text-center">{quantity}</span>
      <Button variant="ghost" onClick={() => onChange(Math.min(max, quantity + 1))} disabled={quantity >= max}>+</Button>
    </div>
  );
};
