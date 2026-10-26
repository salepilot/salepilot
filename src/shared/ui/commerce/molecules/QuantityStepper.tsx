import React from 'react';
import { Plus, Minus } from 'lucide-react';

interface QuantityStepperProps {
  quantity: number;
  min?: number;
  max?: number;
  onChange: (q: number) => void;
  disabled?: boolean;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  quantity,
  min = 1,
  max = 99,
  onChange,
  disabled = false,
}) => {
  return (
    <div className="flex items-center border border-gray-200 rounded-xl bg-gray-50 p-1 w-fit">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, quantity - 1))}
        disabled={disabled || quantity <= min}
        aria-label="Disminuir cantidad"
        className="w-9 h-9 flex items-center justify-center rounded-lg text-gray-700 hover:bg-white disabled:opacity-40 disabled:hover:bg-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600"
      >
        <Minus className="w-4 h-4" />
      </button>

      <span
        className="w-10 text-center font-bold text-sm text-gray-900 select-none"
        aria-live="polite"
        aria-label={`Cantidad actual: ${quantity}`}
      >
        {quantity}
      </span>

      <button
        type="button"
        onClick={() => onChange(Math.min(max, quantity + 1))}
        disabled={disabled || quantity >= max}
        aria-label="Aumentar cantidad"
        className="w-9 h-9 flex items-center justify-center rounded-lg text-gray-700 hover:bg-white disabled:opacity-40 disabled:hover:bg-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
};
