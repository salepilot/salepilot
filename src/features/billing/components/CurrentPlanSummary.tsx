import React, { useId } from 'react';
import { Badge, Card } from '@/shared/ui';
import { LimitMeter } from '@/shared/entitlements';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation, formatDate } from '@/shared/i18n';
import type { EntitlementsViewModel, PlanViewModel, SubscriptionViewModel } from '../api/mappers';
import { INTERVAL, LIMIT_LABEL, LIMIT_UNIT, PLAN_LABEL, STATUS_LABEL } from '../api/billing.constants';
import { SubscriptionActions } from './SubscriptionActions';

interface CurrentPlanSummaryProps {
  plan: PlanViewModel;
  subscription: SubscriptionViewModel;
  entitlements: EntitlementsViewModel;
  canManageBilling: boolean;
}

/** «Tu plan»: estado, cobro, consumo y acciones en un solo lugar, antes de comparar planes. */
export const CurrentPlanSummary: React.FC<CurrentPlanSummaryProps> = ({ plan, subscription, entitlements, canManageBilling }) => {
  const { t } = useTranslation();
  const titleId = useId();
  const isTrial = subscription.status === 'trialing';
  const period = t(subscription.billingInterval === INTERVAL.year ? 'billing.periodYear' : 'billing.periodMonth');

  const description = isTrial
    ? subscription.trialEndsAt
      ? t('billing.trialDescription', { date: formatDate(subscription.trialEndsAt) })
      : t('billing.trialDescriptionNoDate')
    : subscription.currentPeriodEnd
      ? t('billing.renewal', { date: formatDate(subscription.currentPeriodEnd) })
      : t('billing.renewalUnknown');

  const limits = Object.entries(plan.limits).filter(([metric]) => LIMIT_LABEL[metric]);

  return (
    <Card aria-labelledby={titleId} className="space-y-4 ring-2 ring-[var(--color-primary)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-bold text-[var(--color-text)]">
            {t('billing.yourPlan', { plan: plan.name })}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">{description}</p>
        </div>
        <Badge variant={isTrial ? 'success' : 'info'}>{t(STATUS_LABEL[subscription.status])}</Badge>
      </div>

      <div className="space-y-1">
        {subscription.price && <p className="text-sm text-[var(--color-text)]">{t('billing.priceNow', { price: subscription.price.formatted, period })}</p>}
        {subscription.nextPrice && subscription.priceChangesAt && (
          <p className="text-sm text-[var(--color-text)]">
            {t('billing.priceChange', { date: formatDate(subscription.priceChangesAt), price: subscription.nextPrice.formatted, period })}
          </p>
        )}
        {subscription.pendingPlan && subscription.pendingChangeAt && (
          <p className="text-sm text-[var(--color-text)]">
            {t('billing.pendingChange', { plan: t('billing.planName', { name: PLAN_LABEL[subscription.pendingPlan] }), date: formatDate(subscription.pendingChangeAt) })}
          </p>
        )}
        {subscription.cancelAtPeriodEnd && <p className="text-sm text-[var(--color-warning-text)]">{t('billing.cancelScheduled')}</p>}
        {subscription.status === 'past_due' && subscription.gracePeriodEndsAt && (
          <p className="text-sm text-[var(--color-danger-text)]">{t('billing.pastDue', { date: formatDate(subscription.gracePeriodEndsAt) })}</p>
        )}
      </div>

      <section aria-label={t('billing.limitsRegion', { plan: plan.name })} className="space-y-4">
        {entitlements.usageResetsAt && <p className="text-xs text-[var(--color-text-muted)]">{t('billing.usageResets', { date: formatDate(entitlements.usageResetsAt) })}</p>}
        <div className={RESPONSIVE_GRID.form}>
          {limits.map(([metric, value]) => (
            <LimitMeter
              key={metric}
              compact
              metricKey={metric}
              label={t(LIMIT_LABEL[metric])}
              used={entitlements.usage[metric] ?? 0}
              limit={entitlements.limits[metric] ?? value}
              unit={t(LIMIT_UNIT[metric])}
            />
          ))}
        </div>
      </section>

      {canManageBilling ? <SubscriptionActions subscription={subscription} /> : <p className="text-xs text-[var(--color-text-muted)]">{t('billing.managersOnly')}</p>}
    </Card>
  );
};
