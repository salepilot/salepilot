import React from 'react';
import { Icon, UsageMeter, type UsageMeterTone, TextLink } from '@/shared/ui';
import { checkUsageLimit } from './pureCalculations';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { PLANS_PATH, PLANS_SECTION_ID } from './entitlements.constants';

const SEE_PLANS_CLASS = 'inline-flex min-h-11 items-center gap-1 rounded-lg bg-[var(--color-danger)] px-3 text-xs font-bold text-[var(--color-text-inverse)]';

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
  // En la propia pantalla de planes, el enlace baja a la sección de planes en vez de recargar la ruta.
  const onPlansPage = useLocation().pathname === PLANS_PATH;
  const plansAnchor = `#${PLANS_SECTION_ID}`;

  const footer = (
    <>
      {isWarning && !isExceeded && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-warning-bg)] p-2.5 text-xs text-[var(--color-warning-text)]">
          <span className="flex min-w-0 items-center gap-1.5">
            <Icon size="sm" name="Info" className="shrink-0" />
            <span>{t('entitlements.meter.warning80')}</span>
          </span>
          {onPlansPage ? (
            <a href={plansAnchor} className="inline-flex min-h-11 shrink-0 items-center font-semibold underline">
              {t('entitlements.meter.expand')}
            </a>
          ) : (
            <TextLink to={PLANS_PATH} tone="inherit" standalone className="shrink-0">
              {t('entitlements.meter.expand')}
            </TextLink>
          )}
        </div>
      )}

      {isExceeded && showReassuranceAt100 && (
        <div role="alert" className="space-y-1.5 rounded-xl bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger-text)]">
          <div className="flex items-start gap-2">
            <Icon size="sm" name="TriangleAlert" className="mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <p className="font-bold">{t('entitlements.meter.reachedTitle')}</p>
              <p className="leading-relaxed">{t('entitlements.meter.reachedBody')}</p>
            </div>
          </div>
          <div className="flex justify-end">
            {onPlansPage ? (
              <a href={plansAnchor} className={SEE_PLANS_CLASS}>
                <Icon size="xs" name="Sparkles" />
                <span>{t('entitlements.meter.seePlans')}</span>
              </a>
            ) : (
              <Link to={PLANS_PATH} className={SEE_PLANS_CLASS}>
                <Icon size="xs" name="Sparkles" />
                <span>{t('entitlements.meter.seePlans')}</span>
              </Link>
            )}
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
