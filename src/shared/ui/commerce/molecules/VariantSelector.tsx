import React from 'react';
import { Variant } from '../../../commerce/types';

interface VariantSelectorProps {
  variants: Variant[];
  onSelect: (variantId: string) => void;
  selectedVariantId?: string;
}

export const VariantSelector: React.FC<VariantSelectorProps> = ({ variants, onSelect, selectedVariantId }) => {
  return (
    <div className="flex flex-col gap-2">
      {variants.map(variant => (
        <div key={variant.id} className="flex flex-col">
          <button 
            onClick={() => variant.stock > 0 && onSelect(variant.id)}
            className={`p-2 border rounded ${selectedVariantId === variant.id ? 'bg-blue-100 border-blue-500' : ''} ${variant.stock === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
            disabled={variant.stock === 0}
            aria-disabled={variant.stock === 0}
          >
            {variant.name}
          </button>
          {variant.stock === 0 && <span className="text-xs text-red-500">No disponible actualmente</span>}
        </div>
      ))}
    </div>
  );
};
