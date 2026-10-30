import React from 'react';
import { Badge } from '../atoms/Badge';
import { Icon } from '../atoms/Icon';
import { formatNumber, useTranslation } from '@/shared/i18n';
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
  const usedText = formatNumber(used);
  const limitText = formatNumber(limit);
  const progressLabel = t('entitlements.meter.progress', { label, percentage, used: usedText, limit: limitText, unit });
  const remainingLabel = tone === 'exceeded'
    ? t('entitlements.meter.reached')
    : t('entitlements.meter.available', { count: formatNumber(remaining) });

  const bar = (
    <div
      role="progressbar"
      aria-valuenow={used}
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-label={progressLabel}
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
          <span className={`shrink-0 ${toneStyles.text}`}>
            {t('entitlements.meter.compactValue', { percentage, used: usedText, limit: limitText })}
          </span>
        </div>
        {bar}
      </div>
    );
  }

  return (
    <section
      aria-label={t('entitlements.meter.region', { label })}
      className={`space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 shadow-xs sm:p-5 ${className}`}
    >
      <h3 className="text-sm font-bold leading-snug text-[var(--color-text)]">{label}</h3>

      <p className="text-xs text-[var(--color-text-muted)]">
        {t('entitlements.meter.used', { used: usedText, limit: limitText, unit })}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[var(--color-text-muted)]">{remainingLabel}</p>
        <Badge variant={toneStyles.badge} className="shrink-0">
          <Icon name={toneStyles.icon} className="h-3.5 w-3.5 shrink-0" />
          <span>{percentage} %</span>
        </Badge>
      </div>

      {bar}
      {footer}
    </section>
  );
};
