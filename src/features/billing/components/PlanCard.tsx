import React from 'react';
import { Badge, Card, Icon } from '@/shared/ui';
import { useTranslation, formatNumber } from '@/shared/i18n';
import type { BillingInterval, PlanViewModel } from '../api/mappers';
import { type ChangeMode, FEATURE_LABEL, LIMIT_LABEL } from '../api/billing.constants';
import { ChangePlanButton } from './ChangePlanButton';
import { PlanPrice } from './PlanPrice';

interface PlanCardProps {
  plan: PlanViewModel;
  /** El plan actual se marca; su estado y consumo viven en `CurrentPlanSummary`. */
  isCurrent: boolean;
  /** Plan al que el usuario puede pasar desde esta tarjeta; el servidor valida el cambio. */
  upgradeTarget: boolean;
  canManageBilling: boolean;
  /** Sin conexión el cambio de plan se deshabilita: el servidor no podría confirmarlo. */
  disabled?: boolean;
  /** Cómo se cambia de plan desde esta tarjeta (ver `ChangePlanButton`). */
  changeMode: ChangeMode;
  /** Periodo de cobro que se está mirando (el servidor aplica el descuento anual). */
  interval: BillingInterval;
  /** Plan actual y fin del periodo: el diálogo de cambio los usa para explicar cuándo rige. */
  currentPlan: PlanViewModel['id'];
  currentPeriodEnd: Date | null;
}

export const PlanCard: React.FC<PlanCardProps> = ({ plan, isCurrent, upgradeTarget, canManageBilling, disabled = false, changeMode, interval, currentPlan, currentPeriodEnd }) => {
  const { t } = useTranslation();
  const limits = Object.entries(plan.limits).filter(([metric]) => LIMIT_LABEL[metric]);
  const features = Object.keys(FEATURE_LABEL).map((feature) => ({ feature, included: plan.features[feature] === true }));

  return (
    <Card className={`h-full flex flex-col ${isCurrent ? 'ring-2 ring-[var(--color-primary)]' : ''}`}>
      <div className="flex justify-between items-center gap-2 flex-wrap">
        <h3 className="text-lg font-bold text-[var(--color-text)]">{plan.name}</h3>
        {isCurrent && <Badge variant="info">{t('billing.currentPlan')}</Badge>}
      </div>

      <div className="mt-3">
        <PlanPrice plan={plan} interval={interval} />
      </div>

      <section aria-label={t('billing.limitsRegion', { plan: plan.name })} className="mt-6 space-y-4">
        {limits.map(([metric, value]) => (
          <p key={metric} className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
            <Icon name="Check" size={14} className="text-[var(--color-success-text)] shrink-0" />
            <span>
              {t(LIMIT_LABEL[metric])}: {formatNumber(value)}
            </span>
          </p>
        ))}
      </section>

      <ul className="mt-6 space-y-2 text-sm text-[var(--color-text-muted)]">
        {features.map(({ feature, included }) => (
          <li key={feature} className="flex items-center gap-2">
            {included ? (
              <Icon name="Check" size={14} className="text-[var(--color-success-text)] shrink-0" />
            ) : (
              <Icon name="Minus" size={14} className="shrink-0" />
            )}
            <span>{t(FEATURE_LABEL[feature])}</span>
            {!included && <span className="sr-only">{t('billing.featureNotIncluded')}</span>}
          </li>
        ))}
      </ul>

      {canManageBilling && upgradeTarget && (
        <div className="mt-auto pt-6">
          <ChangePlanButton target={plan} interval={interval} disabled={disabled} mode={changeMode} currentPlan={currentPlan} currentPeriodEnd={currentPeriodEnd} />
        </div>
      )}
    </Card>
  );
};
