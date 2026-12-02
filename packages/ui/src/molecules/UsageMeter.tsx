import React from 'react';
import { Badge } from '../atoms/Badge';
import { Icon } from '../atoms/Icon';
import { formatNumber, toMetricNumber, useTranslation } from '../i18n/index';
import { USAGE_METER_TONES } from './usageMeter.styles';

export type UsageMeterTone = keyof typeof USAGE_METER_TONES;

export interface UsageMeterProps {
  label: string;
  used: number;
  limit: number;
  unit: string;
  percentage: number;
  remaining: number;
  tone?: UsageMeterTone;
  compact?: boolean;
  className?: string;
  /** Avisos o acciones que se muestran debajo de la barra (límite alcanzado, ampliar plan…). */
  footer?: React.ReactNode;
}

/**
 * Medidor de consumo reutilizable.
 *
 * La cabecera se apila siempre en vertical para que el título no compita por el ancho
 * con el porcentaje y el saldo restante cuando la tarjeta se estrecha.
 */
export const UsageMeter: React.FC<UsageMeterProps> = ({
  label,
  used,
  limit,
  unit,
  percentage,
  remaining,
  tone = 'ok',
  compact = false,
  className = '',
  footer,
}) => {
  const { t } = useTranslation();
  const toneStyles = USAGE_METER_TONES[tone];
  // Cifras grandes abreviadas en pantalla; el valor exacto queda en el title y en la etiqueta accesible.
  const usedMetric = toMetricNumber(used);
  const limitMetric = toMetricNumber(limit);
  const remainingMetric = toMetricNumber(remaining);
  const exactSummary = `${formatNumber(used)} de ${formatNumber(limit)} ${unit}`;
  // `percentage` llega topado en 100 para la barra; al excederse, el texto dice el valor real.
  const displayPercentage = tone === 'exceeded' ? Math.max(percentage, Math.round((used / Math.max(1, limit)) * 100)) : percentage;
  const progressLabel = t('entitlements.meter.progress', {
    label,
    percentage: displayPercentage,
    used: formatNumber(used),
    limit: formatNumber(limit),
    unit,
  });
  const remainingLabel = tone === 'exceeded'
    ? t('entitlements.meter.reached')
    : t('entitlements.meter.available', { count: remainingMetric.display });

  const bar = (
    <div
      role="meter"
      aria-valuenow={Math.min(used, limit)}
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-valuetext={progressLabel}
      aria-label={label}
      className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)]"
    >
      <div className={`h-full rounded-full ${toneStyles.bar}`} style={{ width: `${percentage}%` }} />
    </div>
  );

  if (compact) {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="truncate font-semibold text-[var(--color-text)]">{label}</span>
          <span className={`shrink-0 tabular-nums ${toneStyles.text}`} title={exactSummary}>
            {t('entitlements.meter.compactValue', { percentage: displayPercentage, used: usedMetric.display, limit: limitMetric.display })}
          </span>
        </div>
        {bar}
        {footer}
      </div>
    );
  }

  return (
    <section
      aria-label={t('entitlements.meter.region', { label })}
      className={`space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 shadow-xs sm:p-5 ${className}`}
    >
      <h3 className="text-sm font-bold leading-snug text-[var(--color-text)]">{label}</h3>

      <p className="min-w-0 text-balance text-xs tabular-nums text-[var(--color-text-muted)]" title={exactSummary}>
        {t('entitlements.meter.used', { used: usedMetric.display, limit: limitMetric.display, unit })}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[var(--color-text-muted)]">{remainingLabel}</p>
        <Badge variant={toneStyles.badge} className="shrink-0">
          <Icon size="xs" name={toneStyles.icon} className="shrink-0" />
          <span>{displayPercentage} %</span>
        </Badge>
      </div>

      {bar}
      {footer}
    </section>
  );
};
