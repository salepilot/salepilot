import { useEffect, useRef, useState } from 'react';
import { formatCalendarDate, formatNumber } from '@/shared/i18n';
import type { OverviewPoint } from '../api/overviewSchema';
import { PATH } from '../lib/dashboard.constants';

export type SeriesKey = 'activeUsers' | 'signups' | 'messages';

export interface TrendChartProps {
  title: string;
  seriesKey: SeriesKey;
  points: readonly OverviewPoint[];
  /** Clase de Tailwind con el token de la serie (`--chart-1..3`): trazo y relleno. */
  strokeClass: string;
  fillClass: string;
  swatchClass: string;
  className?: string;
}

const HEIGHT = 180;
const PAD = { top: 12, right: 12, bottom: 26, left: 44 } as const;
const MAX_DOTS = 31;

/** Tope «redondo» del eje: 1, 2, 5 × 10^n por encima del máximo (mínimo 4 para no exagerar series casi planas). */
export const niceMax = (value: number): number => {
  if (value <= 4) return 4;
  const base = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((candidate) => candidate * base >= value) ?? 10;
  return step * base;
};

const useWidth = (): [React.RefObject<HTMLDivElement | null>, number] => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
};

/**
 * Gráfica de una serie diaria en SVG propio: línea con área, una sola serie y un solo eje (sin doble eje ni 3D).
 * El dibujo es `aria-hidden`; la alternativa accesible es el resumen `sr-only` de la sección y la vista de tabla.
 * Se dibuja al ancho real del contenedor para que los textos del eje no se encojan en 360 px.
 */
export const TrendChart = ({ title, seriesKey, points, strokeClass, fillClass, swatchClass, className = '' }: TrendChartProps) => {
  const [ref, width] = useWidth();
  const values = points.map((point) => point[seriesKey]);
  const max = niceMax(Math.max(0, ...values));
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (index: number): number => PAD.left + (values.length <= 1 ? innerW / 2 : (index / (values.length - 1)) * innerW);
  const y = (value: number): number => PAD.top + innerH - (value / max) * innerH;
  const line = values.map((value, index) => `${index === 0 ? PATH.move : PATH.line}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join(' ');
  const area = values.length > 0 ? `${line} L${x(values.length - 1).toFixed(1)} ${y(0)} L${x(0).toFixed(1)} ${y(0)} Z` : '';
  const ticks = [0, max / 2, max];
  const labelIndexes = values.length === 0 ? [] : [...new Set([0, Math.floor((values.length - 1) / 2), values.length - 1])];
  const first = points[0];

  return (
    <figure className={`min-w-0 overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4 ${className}`}>
      <figcaption className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
        <span aria-hidden="true" className={`inline-block h-3 w-3 shrink-0 rounded-sm ${swatchClass}`} />
        <span className="min-w-0 break-words">{title}</span>
      </figcaption>
      <div ref={ref} className="h-[180px] w-full">
        {width > 0 && first ? (
          <svg aria-hidden="true" focusable="false" width={width} height={HEIGHT} className="block overflow-visible">
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} className="stroke-[var(--color-border-subtle)]" strokeWidth={1} />
                <text x={PAD.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle" className="fill-[var(--color-text-muted)] text-[11px]">
                  {formatNumber(Math.round(tick))}
                </text>
              </g>
            ))}
            <path d={area} className={fillClass} />
            <path d={line} fill="none" className={strokeClass} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {values.length <= MAX_DOTS
              ? values.map((value, index) => <circle key={points[index]?.date ?? index} cx={x(index)} cy={y(value)} r={2.5} className={`${strokeClass} fill-[var(--color-surface-card)]`} strokeWidth={1.5} />)
              : null}
            {labelIndexes.map((index) => (
              <text
                key={index}
                x={x(index)}
                y={HEIGHT - 6}
                textAnchor={index === 0 ? 'start' : index === values.length - 1 ? 'end' : 'middle'}
                className="fill-[var(--color-text-muted)] text-[11px]"
              >
                {formatCalendarDate(points[index]?.date ?? '')}
              </text>
            ))}
          </svg>
        ) : null}
      </div>
    </figure>
  );
};
