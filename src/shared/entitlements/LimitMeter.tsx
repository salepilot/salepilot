import React from 'react';
import { Icon, UsageMeter, type UsageMeterTone } from '@/shared/ui';
import { checkUsageLimit } from './pureCalculations';
import { Link } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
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

/**
 * Adaptador de negocio del medidor de consumo: interpreta el límite y añade
 * los avisos de advertencia o límite alcanzado sobre la molécula `UsageMeter`.
 */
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
  const tone: UsageMeterTone = isExceeded ? 'exceeded' : isWarning ? 'warning' : 'ok';

  const footer = (
    <>
      {isWarning && !isExceeded && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-warning-bg)] p-2.5 text-xs text-[var(--color-warning-text)]">
          <span className="flex min-w-0 items-center gap-1.5">
            <Icon name="Info" className="h-4 w-4 shrink-0" />
            <span>{t('entitlements.meter.warning80')}</span>
          </span>
          <Link to={PLANS_PATH} className="inline-flex min-h-11 shrink-0 items-center font-bold underline">
            {t('entitlements.meter.expand')}
          </Link>
        </div>
      )}

      {isExceeded && showReassuranceAt100 && (
        <div role="alert" className="space-y-1.5 rounded-xl bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger-text)]">
          <div className="flex items-start gap-2">
            <Icon name="TriangleAlert" className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-0.5">
              <p className="font-bold">{t('entitlements.meter.reachedTitle')}</p>
              <p className="leading-relaxed">{t('entitlements.meter.reachedBody')}</p>
            </div>
          </div>
          <div className="flex justify-end">
            <Link to={PLANS_PATH} className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-[var(--color-danger)] px-3 text-xs font-bold text-[var(--color-text-inverse)]">
              <Icon name="Sparkles" className="h-3.5 w-3.5" />
              <span>{t('entitlements.meter.seePlans')}</span>
            </Link>
          </div>
        </div>
      )}
    </>
  );

  return (
    <UsageMeter
      label={label}
      used={used}
      limit={limit}
      unit={unit}
      percentage={percentage}
      remaining={remaining}
      tone={tone}
      compact={compact}
      className={className}
      footer={footer}
    />
  );
};
