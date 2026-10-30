import React from 'react';
import { Check, Minus } from 'lucide-react';
import { Badge, Card, Icon } from '@/shared/ui';
import { createMoney } from '@/shared/api/money';
import { LimitMeter } from '@/shared/entitlements';
import { useTranslation, formatDate, formatNumber } from '@/shared/i18n';
import type { BillingInterval, EntitlementsViewModel, PlanViewModel, SubscriptionViewModel } from '../api/mappers';
import { type ChangeMode, PLAN_LABEL, FEATURE_LABEL, INTERVAL, LIMIT_LABEL, LIMIT_UNIT, STATUS_LABEL } from '../api/billing.constants';
import { ChangePlanButton } from './ChangePlanButton';
import { SubscriptionActions } from './SubscriptionActions';

interface PlanCardProps {
  plan: PlanViewModel;
  /** Solo el plan actual recibe suscripción y entitlements (consumo a la fecha). */
  current?: { subscription: SubscriptionViewModel; entitlements: EntitlementsViewModel };
  /** Plan al que el usuario puede pasar desde esta tarjeta; el servidor valida el cambio. */
  upgradeTarget: boolean;
  canManageBilling: boolean;
  /** Cómo se cambia de plan desde esta tarjeta (ver `ChangePlanButton`). */
  changeMode: ChangeMode;
  /** Periodo de cobro que se está mirando (el servidor aplica el descuento anual). */
  interval: BillingInterval;
}

export const PlanCard: React.FC<PlanCardProps> = ({ plan, current, upgradeTarget, canManageBilling, changeMode, interval }) => {
  const { t } = useTranslation();
  const subscription = current?.subscription;
  const isTrial = subscription?.status === 'trialing';

  const description = !subscription
    ? null
    : isTrial
      ? subscription.trialEndsAt
        ? t('billing.trialDescription', { date: formatDate(subscription.trialEndsAt) })
        : t('billing.trialDescriptionNoDate')
      : subscription.currentPeriodEnd
        ? t('billing.renewal', { date: formatDate(subscription.currentPeriodEnd) })
        : t('billing.renewalUnknown');

  const isYearly = interval === INTERVAL.year;
  const isFree = plan.priceMonthly.amount === 0;
  const price = isYearly ? plan.priceAnnually : plan.priceMonthly;
  const regularPrice = isYearly ? plan.regularPriceAnnually : plan.regularPriceMonthly;
  const hasPriceChange = !isFree && regularPrice.amount !== price.amount;
  const subscriptionPeriod = t(subscription?.billingInterval === INTERVAL.year ? 'billing.periodYear' : 'billing.periodMonth');

  const limits = Object.entries(plan.limits).filter(([metric]) => LIMIT_LABEL[metric]);
  const features = Object.keys(FEATURE_LABEL).map((feature) => ({ feature, included: plan.features[feature] === true }));

  return (
    <Card className={`h-full flex flex-col ${current ? 'ring-2 ring-[var(--color-primary)]' : ''}`}>
      <div className="flex justify-between items-center gap-2 flex-wrap">
        <h3 className="text-lg font-bold text-[var(--color-text)]">{plan.name}</h3>
        {subscription && (
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="success">{t('billing.currentPlan')}</Badge>
            <Badge variant={isTrial ? 'success' : 'info'}>{t(STATUS_LABEL[subscription.status])}</Badge>
          </div>
        )}
      </div>

      <p className="text-3xl font-bold mt-3 text-[var(--color-primary)]">
        {isFree ? (
          t('billing.freeTrialName')
        ) : (
          <>
            {price.formatted}
            <span className="text-sm font-normal text-[var(--color-text-muted)]">{t(isYearly ? 'billing.perYear' : 'billing.perMonth')}</span>
          </>
        )}
      </p>
      {isFree && plan.trialDays > 0 && <p className="text-xs text-[var(--color-text-muted)] mt-1">{t('billing.freeTrialNote', { count: plan.trialDays })}</p>}
      {hasPriceChange && (
        <p className="text-xs text-[var(--color-text-muted)] mt-1">
          {isYearly
            ? t('billing.thenYearly', { price: regularPrice.formatted })
            : t('billing.thenMonthly', { months: plan.launchMonths, price: regularPrice.formatted })}
        </p>
      )}
      {!isFree && isYearly && (
        <p className="text-xs text-[var(--color-text-muted)] mt-1">{t('billing.annualEquivalent', { price: createMoney(Math.round(price.amount / 12)).formatted })}</p>
      )}

      {subscription && (
        <div className="mt-2 space-y-1">
          <p className="text-xs text-[var(--color-text-muted)]">{description}</p>
          {subscription.price && <p className="text-xs text-[var(--color-text)]">{t('billing.priceNow', { price: subscription.price.formatted, period: subscriptionPeriod })}</p>}
          {subscription.nextPrice && subscription.priceChangesAt && (
            <p className="text-xs text-[var(--color-text)]">
              {t('billing.priceChange', {
                date: formatDate(subscription.priceChangesAt),
                price: subscription.nextPrice.formatted,
                period: subscriptionPeriod,
              })}
            </p>
          )}
          {subscription.pendingPlan && subscription.pendingChangeAt && (
            <p className="text-xs text-[var(--color-text)]">
              {t('billing.pendingChange', { plan: t(`billing.planName`, { name: PLAN_LABEL[subscription.pendingPlan] }), date: formatDate(subscription.pendingChangeAt) })}
            </p>
          )}
          {subscription.cancelAtPeriodEnd && <p className="text-xs text-[var(--color-warning-text)]">{t('billing.cancelScheduled')}</p>}
        </div>
      )}

      <section aria-label={t('billing.limitsRegion', { plan: plan.name })} className="mt-6 space-y-4">
        {current?.entitlements.usageResetsAt && (
          <p className="text-xs text-[var(--color-text-muted)]">{t('billing.usageResets', { date: formatDate(current.entitlements.usageResetsAt) })}</p>
        )}
        {limits.map(([metric, value]) => {
          const label = t(LIMIT_LABEL[metric]);
          if (!current) {
            return (
              <p key={metric} className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
                <Icon icon={Check} size="xs" aria-hidden="true" className="text-[var(--color-success-text)] shrink-0" />
                <span>
                  {label}: {formatNumber(value)}
                </span>
              </p>
            );
          }
          return (
            <LimitMeter
              key={metric}
              compact
              metricKey={metric}
              label={label}
              used={current.entitlements.usage[metric] ?? 0}
              limit={current.entitlements.limits[metric] ?? value}
              unit={t(LIMIT_UNIT[metric])}
            />
          );
        })}
      </section>

      <ul className="mt-6 space-y-2 text-sm text-[var(--color-text-muted)]">
        {features.map(({ feature, included }) => (
          <li key={feature} className={`flex items-center gap-2 ${included ? '' : 'opacity-70'}`}>
            {included ? (
              <Icon icon={Check} size="xs" aria-hidden="true" className="text-[var(--color-success-text)] shrink-0" />
            ) : (
              <Icon icon={Minus} size="xs" aria-hidden="true" className="shrink-0" />
            )}
            <span>{t(FEATURE_LABEL[feature])}</span>
            {!included && <span className="sr-only">{t('billing.featureNotIncluded')}</span>}
          </li>
        ))}
      </ul>

      {canManageBilling ? (
        <div className="mt-auto pt-6 space-y-3">
          {upgradeTarget && <ChangePlanButton target={plan} interval={interval} mode={changeMode} />}
          {subscription && <SubscriptionActions subscription={subscription} />}
        </div>
      ) : (
        subscription && <p className="mt-auto pt-6 text-xs text-[var(--color-text-muted)]">{t('billing.managersOnly')}</p>
      )}
    </Card>
  );
};
