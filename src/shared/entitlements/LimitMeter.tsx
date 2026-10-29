import React from 'react';
import { checkUsageLimit } from './pureCalculations';
import { AlertTriangle, CheckCircle, Info, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation, formatNumber } from '@/shared/i18n';
import { PLANS_PATH } from './entitlements.constants';

export interface LimitMeterProps {
  metricKey?: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
  compact?: boolean;
  showReassuranceAt100?: boolean;
  className?: string;
}

const TONE = {
  ok: { textBold: 'font-bold text-[var(--color-primary)]', bar: 'bg-[var(--color-primary)]', chip: 'bg-[var(--color-primary-light)] text-[var(--color-primary)]' },
  warning: { textBold: 'font-bold text-[var(--color-warning-text)]', bar: 'bg-[var(--color-warning)]', chip: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]' },
  exceeded: { textBold: 'font-bold text-[var(--color-danger-text)]', bar: 'bg-[var(--color-danger)]', chip: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]' },
} as const;

export const LimitMeter: React.FC<LimitMeterProps> = ({
  metricKey = 'messages_month',
  label,
  used,
  limit,
  unit,
  compact = false,
  showReassuranceAt100 = true,
  className = '',
}) => {
  const { t } = useTranslation();
  const { percentage, remaining, isWarning, isExceeded } = checkUsageLimit(used, limit, metricKey);
  const tone = isExceeded ? TONE.exceeded : isWarning ? TONE.warning : TONE.ok;
  const usedText = formatNumber(used);
  const limitText = formatNumber(limit);
  const progressLabel = t('entitlements.meter.progress', { label, percentage, used: usedText, limit: limitText, unit });

  const bar = (
    <div
      role="progressbar"
      aria-valuenow={used}
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-label={progressLabel}
      className="w-full bg-[var(--color-surface-subtle)] h-2.5 rounded-full overflow-hidden border border-[var(--color-border)]"
    >
      <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${percentage}%` }} />
    </div>
  );

  if (compact) {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div className="flex justify-between items-baseline text-xs gap-2">
          <span className="font-semibold text-[var(--color-text)] truncate">{label}</span>
          <span className={tone.textBold}>{t('entitlements.meter.compactValue', { percentage, used: usedText, limit: limitText })}</span>
        </div>
        {bar}
      </div>
    );
  }

  return (
    <section
      aria-label={t('entitlements.meter.region', { label })}
      className={`p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-3 ${className}`}
    >
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--color-text)]">{label}</h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{t('entitlements.meter.used', { used: usedText, limit: limitText, unit })}</p>
        </div>

        <div className="text-right shrink-0">
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${tone.chip}`}>
            {isExceeded ? <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : isWarning ? <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : <CheckCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span>{percentage} %</span>
          </span>
          <p className="text-xs text-[var(--color-text-muted)] mt-1 font-medium whitespace-nowrap">
            {isExceeded ? t('entitlements.meter.reached') : t('entitlements.meter.available', { count: formatNumber(remaining) })}
          </p>
        </div>
      </div>

      {bar}

      {isWarning && !isExceeded && (
        <div role="status" className="p-2.5 rounded-xl bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 min-w-0">
            <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('entitlements.meter.warning80')}</span>
          </span>
          <Link to={PLANS_PATH} className="font-bold underline shrink-0 min-h-11 inline-flex items-center">
            {t('entitlements.meter.expand')}
          </Link>
        </div>
      )}

      {isExceeded && showReassuranceAt100 && (
        <div role="alert" className="p-3 rounded-xl bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] text-xs space-y-1.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-bold">{t('entitlements.meter.reachedTitle')}</p>
              <p className="leading-relaxed">{t('entitlements.meter.reachedBody')}</p>
            </div>
          </div>
          <div className="flex justify-end">
            <Link to={PLANS_PATH} className="inline-flex items-center gap-1 min-h-11 text-xs font-bold bg-[var(--color-danger)] text-[var(--color-text-inverse)] px-3 rounded-lg">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('entitlements.meter.seePlans')}</span>
            </Link>
          </div>
        </div>
      )}
    </section>
  );
};
