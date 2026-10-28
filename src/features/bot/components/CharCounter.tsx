import React from 'react';

interface CharCounterProps {
  current: number;
  max: number;
  id?: string;
}

export const CharCounter: React.FC<CharCounterProps> = ({ current, max, id }) => {
  const isNearLimit = current >= max * 0.8;
  const isExceeded = current > max;

  return (
    <div
      id={id}
      className={`text-xs font-mono transition-colors text-right ${
        isExceeded
          ? 'text-[var(--color-danger)] font-bold'
          : isNearLimit
          ? 'text-[var(--color-warning-text)] font-semibold'
          : 'text-[var(--color-text-subtle)]'
      }`}
      aria-live={isNearLimit ? 'polite' : 'off'}
      aria-atomic="true"
    >
      {current} / {max} caracteres
    </div>
  );
};
