import React from 'react';
import { Money } from '../../../commerce/types';

interface PriceProps {
  currentPrice: Money;
  previousPrice?: Money;
  className?: string;
}

export const Price: React.FC<PriceProps> = ({ currentPrice, previousPrice, className = '' }) => {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="font-bold text-lg text-gray-900">{currentPrice.formatted}</span>
      {previousPrice && (
        <span className="text-sm text-gray-500 line-through">{previousPrice.formatted}</span>
      )}
    </div>
  );
};
