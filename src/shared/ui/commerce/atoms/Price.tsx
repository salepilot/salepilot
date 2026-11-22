import React from 'react';
import { Money } from '../../../commerce/types';
import { MoneyText } from '../../molecules/MoneyText';

interface PriceProps {
  currentPrice: Money;
  previousPrice?: Money | undefined;
  className?: string | undefined;
}

/** Precio de tienda: siempre el valor completo (`MoneyText mode="exact"`), sin abreviar ni partir la cifra. */
export const Price: React.FC<PriceProps> = ({ currentPrice, previousPrice, className = '' }) => {
  return (
    <div className={`flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <MoneyText
        amount={currentPrice.amount}
        mode="exact"
        size="lg"
        className="font-bold text-[var(--color-text)]"
      />
      {previousPrice && (
        <MoneyText
          amount={previousPrice.amount}
          mode="exact"
          size="md"
          className="text-[var(--color-text-muted)] line-through"
        />
      )}
    </div>
  );
};
