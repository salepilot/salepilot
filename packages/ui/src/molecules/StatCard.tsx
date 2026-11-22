import React from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { MetricNumber } from '../format/formatters';
import { Skeleton } from '../atoms/Skeleton';
import {
  STAT_CARD_BASE,
  STAT_CARD_DEFAULT_VALUE_SIZE,
  STAT_CARD_ICON_LAYOUTS,
  STAT_CARD_LAYOUTS,
  STAT_CARD_SURFACES,
  STAT_CARD_TONES,
  STAT_CARD_TREND_TONES,
  STAT_CARD_VALUE_SIZES,
  STAT_CARD_VALUE_TYPOGRAPHY,
} from './statCard.styles';

export type StatCardTone = keyof typeof STAT_CARD_TONES;
export type StatCardLayout = keyof typeof STAT_CARD_LAYOUTS;
export type StatCardSurface = keyof typeof STAT_CARD_SURFACES;
export type StatCardValueSize = keyof typeof STAT_CARD_VALUE_SIZES;
export type StatTrendDirection = 'up' | 'down' | 'flat';
export type StatTrendSentiment = 'good' | 'bad' | 'neutral';

export interface StatTrend {
  /** Valor visible, p. ej. «23,6 %». */
  value: string;
  direction: StatTrendDirection;
  sentiment?: StatTrendSentiment | undefined;
  /** Texto secundario, p. ej. «frente al periodo anterior». */
  caption?: string | undefined;
  /** Frase completa para lectores de pantalla. */
  srLabel?: string | undefined;
}

export interface StatCardProps {
  label: string;
  /** Valor ya formateado (textos como «+140 %» o duraciones). */
  value?: React.ReactNode | undefined;
  /**
   * Cifra numérica preparada con `toMetricNumber`/`toMetricCurrency`: se muestra abreviada si
   * procede, con el símbolo de moneda aislado y el valor exacto en `title` y para lectores.
   */
  metric?: MetricNumber | undefined;
  icon?: React.ReactNode | undefined;
  description?: React.ReactNode | undefined;
  tone?: StatCardTone | undefined;
  layout?: StatCardLayout | undefined;
  surface?: StatCardSurface | undefined;
  trend?: StatTrend | undefined;
  valueSize?: StatCardValueSize | undefined;
  /** Permite conservar un color de icono específico de una feature. */
  iconClassName?: string | undefined;
  isLoading?: boolean | undefined;
  /** Texto `sr-only` del esqueleto («Cargando»), ya traducido por la app; obligatorio si se usa `isLoading`. */
  loadingLabel?: string | undefined;
  className?: string | undefined;
}

const TREND_ICONS = {
  up: TrendingUp,
  down: TrendingDown,
  flat: Minus,
} as const;

/**
 * Tarjeta de estadística o proyección reutilizable.
 *
 * - `showcase`: métricas del landing y KPIs (etiqueta arriba, cifra debajo, icono a la derecha).
 * - `inline`: métrica con texto e icono en la misma fila.
 * - `centered`: proyecciones o resultados de un simulador.
 *
 * Estructura obligatoria: etiqueta pequeña arriba, cifra con prioridad de ancho debajo,
 * contenedores con `min-w-0` y tarjeta con `overflow-hidden`.
 */
export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  metric,
  icon,
  description,
  tone = 'primary',
  layout = 'showcase',
  surface = 'card',
  trend,
  valueSize,
  iconClassName,
  isLoading = false,
  loadingLabel,
  className = '',
}) => {
  const toneStyles = STAT_CARD_TONES[tone];
  const surfaceClasses = `${STAT_CARD_BASE} ${STAT_CARD_SURFACES[surface]}`;
  const size = valueSize ?? STAT_CARD_DEFAULT_VALUE_SIZE[layout];
  /**
   * La cifra no se parte nunca: `nowrap` + `clamp()` + abreviatura compacta la mantienen en una línea.
   * `min-w-0` y `overflow-hidden` de la tarjeta contienen cualquier caso extremo.
   */
  const valueClasses = `${STAT_CARD_VALUE_TYPOGRAPHY[layout]} ${STAT_CARD_VALUE_SIZES[size]} ${toneStyles.value} block max-w-full whitespace-nowrap`;
  const iconClasses = `${STAT_CARD_ICON_LAYOUTS[layout]} ${iconClassName ?? toneStyles.icon}`;

  if (isLoading) {
    return (
      <div className={`${surfaceClasses} p-5 ${className}`} role="status" aria-busy="true">
        <span className="sr-only">{loadingLabel}</span>
        <Skeleton className="mb-2 h-3 w-24" />
        <Skeleton className="mb-2 h-7 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
    );
  }

  /** Símbolo de moneda en su propio contenedor y valor exacto siempre disponible. */
  const valueBlock = metric ? (
    <>
      <span className={valueClasses} title={metric.exactFull} aria-hidden={metric.compact || undefined}>
        {metric.symbol && (
          <span className="mr-1 align-baseline text-[0.6em] font-bold opacity-80">{metric.symbol}</span>
        )}
        {metric.display}
      </span>
      {metric.compact && <span className="sr-only">{metric.exactFull}</span>}
    </>
  ) : (
    <span className={valueClasses}>{value}</span>
  );

  const TrendIcon = TREND_ICONS[trend?.direction ?? 'flat'];
  const trendBlock = trend ? (
    <p
      className={`mt-1 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs font-medium ${STAT_CARD_TREND_TONES[trend.sentiment ?? 'neutral']} ${
        layout === 'centered' ? 'justify-center' : ''
      }`}
    >
      <TrendIcon size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap" aria-hidden="true">{trend.value}</span>
      {trend.caption && (
        <span className="whitespace-nowrap font-normal text-[var(--color-text-muted)]" aria-hidden="true">
          {trend.caption}
        </span>
      )}
      {trend.srLabel && <span className="sr-only">{trend.srLabel}</span>}
    </p>
  ) : null;

  if (layout === 'inline') {
    return (
      <div className={`${surfaceClasses} ${STAT_CARD_LAYOUTS.inline} ${className}`}>
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold text-[var(--color-text-muted)]">{label}</p>
          {valueBlock}
          {trendBlock}
          {description && <div className="mt-1 text-xs text-[var(--color-text-muted)]">{description}</div>}
        </div>
        {icon && (
          <div aria-hidden="true" className={`flex items-center justify-center ${iconClasses}`}>
            {icon}
          </div>
        )}
      </div>
    );
  }

  if (layout === 'centered') {
    return (
      <div className={`${surfaceClasses} ${STAT_CARD_LAYOUTS.centered} ${className}`}>
        {icon && (
          <span aria-hidden="true" className={`flex items-center justify-center ${iconClasses}`}>
            {icon}
          </span>
        )}
        {valueBlock}
        <span className="mt-1 block text-xs font-semibold text-[var(--color-text-muted)]">{label}</span>
        {trendBlock}
        {description && <div className="mt-2 text-xs text-[var(--color-text-muted)]">{description}</div>}
      </div>
    );
  }

  return (
    <div className={`${surfaceClasses} ${STAT_CARD_LAYOUTS.showcase} ${className}`}>
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          {icon ? (
            <span aria-hidden="true" className={`flex items-center justify-center ${iconClasses}`}>
              {icon}
            </span>
          ) : (
            <span />
          )}
          {valueBlock}
        </div>
        <h3 className="flex items-center gap-1.5 text-base font-bold text-[var(--color-text)]">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-primary)]" />
          <span>{label}</span>
        </h3>
        {description && <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-muted)]">{description}</p>}
        {trendBlock}
      </div>
    </div>
  );
};
