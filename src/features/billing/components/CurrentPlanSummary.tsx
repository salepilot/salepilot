import React, { useId } from 'react';
import { Badge, type BadgeProps, Card } from '@/shared/ui';
import type { TranslationKey } from '@/shared/i18n/types';
import { LimitMeter } from '@/shared/entitlements';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation, formatDate } from '@/shared/i18n';
import type { EntitlementsViewModel, PlanViewModel, SubscriptionViewModel } from '../api/mappers';
import { INTERVAL, LIMIT_LABEL, STATE_MESSAGE, LIMIT_UNIT, PLAN_LABEL, STATUS_LABEL } from '../api/billing.constants';
import { SubscriptionActions } from './SubscriptionActions';

interface CurrentPlanSummaryProps {
  plan: PlanViewModel;
  subscription: SubscriptionViewModel;
  entitlements: EntitlementsViewModel;
  canManageBilling: boolean;
  /** Sin conexión las acciones de la suscripción quedan deshabilitadas. */
  isOffline?: boolean;
}

/** Variante de la insignia según el estado: lo que pide atención va en advertencia. */
const STATUS_BADGE: Record<SubscriptionViewModel['status'], NonNullable<BadgeProps['variant']>> = {
  trialing: 'success',
  active: 'info',
  free: 'info',
  past_due: 'warning',
  trial_expired: 'warning',
  canceled: 'neutral',
};

/** Texto de la tarjeta según el estado de la suscripción; la fecha de renovación solo aplica a una suscripción activa. */
type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

const describeStatus = (subscription: SubscriptionViewModel, t: Translate): string => {
  switch (subscription.status) {
    case 'trialing':
      return subscription.trialEndsAt ? t('billing.trialDescription', { date: formatDate(subscription.trialEndsAt) }) : t('billing.trialDescriptionNoDate');
    case 'active':
      return subscription.currentPeriodEnd ? t('billing.renewal', { date: formatDate(subscription.currentPeriodEnd) }) : t('billing.renewalUnknown');
    case 'past_due':
    case 'trial_expired':
    case 'canceled':
    case 'free':
      return t(STATE_MESSAGE[subscription.status]);
  }
};

/** «Tu plan»: estado, cobro, consumo y acciones en un solo lugar, antes de comparar planes. */
export const CurrentPlanSummary: React.FC<CurrentPlanSummaryProps> = ({ plan, subscription, entitlements, canManageBilling, isOffline = false }) => {
  const { t } = useTranslation();
  const titleId = useId();
    const period = t(subscription.billingInterval === INTERVAL.year ? 'billing.periodYear' : 'billing.periodMonth');

  const description = describeStatus(subscription, t);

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
        <Badge variant={STATUS_BADGE[subscription.status]}>{t(STATUS_LABEL[subscription.status])}</Badge>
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
      </div>

      <section aria-label={t('billing.limitsRegion', { plan: plan.name })} className="space-y-4">
        {entitlements.usageResetsAt && <p className="text-xs text-[var(--color-text-muted)]">{t('billing.usageResets', { date: formatDate(entitlements.usageResetsAt) })}</p>}
        <div className={RESPONSIVE_GRID.form}>
          {limits.map(([metric, value]) => {
            const label = LIMIT_LABEL[metric];
            const unit = LIMIT_UNIT[metric];
            if (!label || !unit) return null;
            return (
              <LimitMeter
                key={metric}
                compact
                metricKey={metric}
                label={t(label)}
                used={entitlements.usage[metric] ?? 0}
                limit={entitlements.limits[metric] ?? value}
                unit={t(unit)}
              />
            );
          })}
        </div>
      </section>

      {canManageBilling ? <SubscriptionActions subscription={subscription} disabled={isOffline} /> : <p className="text-xs text-[var(--color-text-muted)]">{t('billing.managersOnly')}</p>}
    </Card>
  );
};
