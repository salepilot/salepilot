import React from 'react';
import { toMetricCurrency } from '@/shared/i18n';
import { LOCALE, CURRENCY } from '@/shared/i18n/format.constants';

/**
 * Cifra monetaria con una sola forma de renderizarse en toda la app.
 *
 * - `exact` (por defecto): valor completo, obligatorio en totales legales (pedido, checkout, factura).
 * - `compact`: abrevia desde 1.000.000 (`4,2 M`) y deja el valor exacto en `title` y para lectores
 *   de pantalla. Reservado para tarjetas de métricas y medidores.
 * - El símbolo de moneda va en su propio contenedor y la cifra nunca se parte (`nowrap`).
 */
export interface MoneyTextProps {
  amount: number;
  /** Moneda ISO 4217; por defecto la del catálogo (COP). */
  currency?: string;
  mode?: 'exact' | 'compact';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Alineación cuando se usa como bloque dentro de una celda o fila. */
  align?: 'left' | 'right';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-[clamp(1.05rem,2vw,1.25rem)]',
  xl: 'text-[clamp(1.25rem,2.6vw,1.5rem)]',
} as const;

const formatterFor = (currency: string): Intl.NumberFormat =>
  new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  });

export const MoneyText: React.FC<MoneyTextProps> = ({
  amount,
  currency = CURRENCY,
  mode = 'exact',
  size = 'md',
  align = 'left',
  className = '',
}) => {
  const formatter = formatterFor(currency);
  const parts = formatter.formatToParts(amount);
  const symbol = parts.find((part) => part.type === 'currency')?.value ?? currency;
  const exactFull = formatter.format(amount).replace(/\u00a0/g, ' ');
  const display = parts
    .filter((part) => part.type !== 'currency')
    .map((part) => part.value)
    .join('')
    .trim();

  // La abreviatura solo aplica al peso colombiano y desde el millón.
  const compactMetric = mode === 'compact' && currency === CURRENCY ? toMetricCurrency(amount) : null;
  const compact = compactMetric !== null && compactMetric.compact;
  const visibleValue = compact && compactMetric ? compactMetric.display : display;

  return (
    <>
      <span
        title={compact ? compactMetric?.exactFull : exactFull}
        aria-hidden={compact || undefined}
        className={`inline whitespace-nowrap tabular-nums ${SIZE_CLASSES[size]} ${align === 'right' ? 'text-right' : ''} ${className}`}
      >
        <span className="text-[0.72em] font-semibold opacity-80">{symbol}</span>{' '}
        <span>{visibleValue}</span>
      </span>
      {compact && compactMetric && <span className="sr-only">{compactMetric.exactFull}</span>}
    </>
  );
};
