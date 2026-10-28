import React, { useEffect, useRef } from 'react';
import { Skeleton, ErrorState, Card, Badge } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/features/auth/model/permissions';
import { useTranslation } from '@/shared/i18n';
import { useSubscription, usePlans, useEntitlements, useUsage } from '../api/useBilling';
import { USAGE_BARS, USAGE_MESSAGES_METRIC, FEATURE_LABEL, LIMIT_LABEL } from '../api/billing.constants';
import { PlanSummary, UsageBar, UsageHistoryChart } from '../components';
import { Check, ShieldAlert } from 'lucide-react';

export const SubscriptionPage = () => {
  const { t } = useTranslation();
  const { user } = useRBAC();
  const role = user?.role;
  const canRead = role ? can(role, 'billing:read') : false;
  const canManageBilling = role ? can(role, 'billing:manage') : false;
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const subscriptionQuery = useSubscription();
  const plansQuery = usePlans();
  const entitlementsQuery = useEntitlements();
  const usageQuery = useUsage();

  const subscription = subscriptionQuery.data;
  const entitlements = entitlementsQuery.data;
  const isLoading = subscriptionQuery.isLoading || plansQuery.isLoading || entitlementsQuery.isLoading || usageQuery.isLoading;
  const loadError = subscriptionQuery.error ?? entitlementsQuery.error ?? plansQuery.error;

  useEffect(() => {
    h1Ref.current?.focus();
  }, [subscription?.plan]);

  if (!canRead) {
    return (
      <div className="max-w-6xl mx-auto">
        <div role="alert" className="flex flex-col items-center text-center p-8 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)]">
          <ShieldAlert size={28} aria-hidden="true" className="text-[var(--color-danger)] mb-3" />
          <h1 className="text-lg font-bold text-[var(--color-text)]">{t('billing.restrictedAccess')}</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-md">{t('billing.noPermissionDesc')}</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-6 max-w-6xl mx-auto">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-10 w-full max-w-72" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    );
  }

  if (loadError || !subscription || !entitlements) {
    return (
      <div className="max-w-6xl mx-auto space-y-4">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">{t('billing.title')}</h1>
        <ErrorState
          error={loadError}
          title={t('billing.loadError')}
          message={t('billing.loadErrorDesc')}
          onRetry={() => {
            void subscriptionQuery.refetch();
            void entitlementsQuery.refetch();
            void plansQuery.refetch();
          }}
        />
      </div>
    );
  }

  const plans = plansQuery.data ?? [];
  const messageHistory = (usageQuery.data ?? []).filter((item) => item.metric === USAGE_MESSAGES_METRIC);

  return (
    <div className="space-y-8 pb-24 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
            {t('billing.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('billing.subtitle')}</p>
        </div>
      </div>

      <PlanSummary subscription={subscription} plans={plans} canManageBilling={canManageBilling} />

      <section aria-labelledby="billing-limits" className="space-y-4">
        <h2 id="billing-limits" className="text-sm font-bold text-[var(--color-text)]">
          {t('billing.currentPlanLimits')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {USAGE_BARS.filter((bar) => entitlements.limits[bar.metric] !== undefined).map((bar) => (
            <UsageBar
              key={bar.metric}
              metricName={bar.metric}
              label={t(bar.label)}
              used={entitlements.usage[bar.metric] ?? 0}
              limit={entitlements.limits[bar.metric] ?? 0}
              unit={t(bar.unit)}
            />
          ))}
        </div>
      </section>

      <UsageHistoryChart items={messageHistory} />

      <section aria-labelledby="billing-plans" className="space-y-4 pt-4">
        <h2 id="billing-plans" className="text-base font-bold text-[var(--color-text)]">
          {t('billing.availablePlans')}
        </h2>
        {plans.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('billing.plansEmpty')}</p>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              const isCurrent = subscription.plan === plan.id;
              return (
                <li key={plan.id}>
                  <Card className={`h-full flex flex-col ${isCurrent ? 'ring-2 ring-[var(--color-primary)]' : ''}`}>
                    <div className="flex justify-between items-center gap-2">
                      <h3 className="text-lg font-bold text-[var(--color-text)]">{plan.name}</h3>
                      {isCurrent && <Badge variant="success">{t('billing.currentPlan')}</Badge>}
                    </div>

                    <p className="text-3xl font-bold mt-3 text-[var(--color-primary)]">
                      {plan.priceMonthly.formatted}
                      <span className="text-sm font-normal text-[var(--color-text-muted)]">{t('billing.perMonth')}</span>
                    </p>

                    <ul className="mt-6 space-y-2 text-sm text-[var(--color-text-muted)]">
                      {Object.entries(plan.limits).map(([metric, value]) => {
                        const label = LIMIT_LABEL[metric];
                        return label ? (
                          <li key={metric} className="flex items-center gap-2">
                            <Check size={14} aria-hidden="true" className="text-[var(--color-success-text)] shrink-0" />
                            <span>
                              {t(label)}: {value}
                            </span>
                          </li>
                        ) : null;
                      })}
                      {Object.entries(plan.features)
                        .filter(([, included]) => included)
                        .map(([feature]) => {
                          const label = FEATURE_LABEL[feature];
                          return label ? (
                            <li key={feature} className="flex items-center gap-2">
                              <Check size={14} aria-hidden="true" className="text-[var(--color-success-text)] shrink-0" />
                              <span>{t(label)}</span>
                            </li>
                          ) : null;
                        })}
                    </ul>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
