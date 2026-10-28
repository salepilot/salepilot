import React from 'react';
import { Skeleton, ErrorState, Card, Badge } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/features/auth/model/permissions';
import { useTranslation } from '@/shared/i18n';
import {
  useSubscription,
  usePlans,
  useEntitlements,
  useUsage,
} from '../api/useBilling';
import {
  PlanSummary,
  UsageBar,
  UsageHistoryChart,
  ChangePlanButton,
} from '../components';
import { Check, Sparkles, ShieldAlert } from 'lucide-react';

export const SubscriptionPage = () => {
  const { t } = useTranslation();
  const { user } = useRBAC();
  const canManageBilling = user?.role ? can(user.role, 'billing:manage') : false;

  const { data: subscription, isLoading: subLoading, error: subError, refetch: refetchSub } = useSubscription();
  const { data: plans = [], isLoading: plansLoading } = usePlans();
  const { data: entitlements, isLoading: entLoading } = useEntitlements();
  const { isLoading: usageLoading } = useUsage();

  if (user?.role && !can(user.role, 'billing:read')) {
    return (
      <div className="max-w-6xl mx-auto p-4">
        <div className="flex flex-col items-center justify-center text-center p-8 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)]">
          <div className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-full mb-3">
            <ShieldAlert size={28} />
          </div>
          <h2 className="text-lg font-bold text-[var(--color-text)]">{t('billing.restrictedAccess')}</h2>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-md">
            {t('billing.noPermissionDesc')}
          </p>
        </div>
      </div>
    );
  }

  if (subLoading || plansLoading || entLoading || usageLoading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto p-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    );
  }

  if (subError || !subscription || !entitlements) {
    return (
      <div className="max-w-6xl mx-auto p-4">
        <ErrorState
          error={subError}
          title={t('billing.loadError')}
          message={t('billing.loadErrorDesc')}
          onRetry={() => refetchSub()}
        />
      </div>
    );
  }

  // Sample daily usage history items for chart
  const dailyHistoryItems = [
    { date: '2026-10-19', metric: 'messages_month', count: 320 },
    { date: '2026-10-20', metric: 'messages_month', count: 410 },
    { date: '2026-10-21', metric: 'messages_month', count: 550 },
    { date: '2026-10-22', metric: 'messages_month', count: 480 },
    { date: '2026-10-23', metric: 'messages_month', count: 620 },
    { date: '2026-10-24', metric: 'messages_month', count: 710 },
    { date: '2026-10-25', metric: 'messages_month', count: 590 },
  ];

  return (
    <div className="space-y-8 pb-24 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">{t('billing.title')}</h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t('billing.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="success" className="text-xs px-3 py-1">
            {t('billing.activePlan', { plan: subscription.plan.toUpperCase() })}
          </Badge>
        </div>
      </div>

      {/* Plan Summary Card */}
      <PlanSummary
        subscription={subscription}
        plans={plans}
        canManageBilling={canManageBilling}
      />

      {/* Usage Limits Section */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-[var(--color-text)] uppercase tracking-wider">
          {t('billing.currentPlanLimits')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <UsageBar
            metricName="messages_month"
            label={t('billing.messagesMonth')}
            used={entitlements.limits.messages_month > 2500 ? 2100 : 850}
            limit={entitlements.limits.messages_month}
            unit={t('billing.unitMessages')}
          />

          <UsageBar
            metricName="seats"
            label={t('billing.seats')}
            used={entitlements.limits.seats > 5 ? 4 : 2}
            limit={entitlements.limits.seats}
            unit={t('billing.unitAgents')}
          />

          <UsageBar
            metricName="channels"
            label={t('billing.channels')}
            used={2}
            limit={entitlements.limits.channels}
            unit={t('billing.unitChannels')}
          />

          <UsageBar
            metricName="connectors"
            label={t('billing.connectors')}
            used={1}
            limit={entitlements.limits.connectors}
            unit={t('billing.unitConnectors')}
          />
        </div>
      </div>

      {/* Usage History Chart */}
      <UsageHistoryChart items={dailyHistoryItems} />

      {/* Plans Comparison Grid */}
      <div className="space-y-4 pt-4">
        <h3 className="text-base font-bold text-[var(--color-text)]">{t('billing.availablePlans')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isCurrent = subscription.plan === plan.id;
            const isPopular = plan.id === 'pro';

            return (
              <Card
                key={plan.id}
                className={`flex flex-col justify-between relative transition-all ${
                  isPopular ? 'border-primary ring-2 ring-primary/20 shadow-md' : ''
                } ${isCurrent ? 'bg-indigo-50/20' : ''}`}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge variant="info" className="flex items-center gap-1 shadow-xs">
                      <Sparkles size={12} /> {t('billing.mostPopular')}
                    </Badge>
                  </div>
                )}

                <div>
                  <div className="flex justify-between items-center">
                    <h4 className="text-lg font-bold text-[var(--color-text)]">{plan.name}</h4>
                    {isCurrent && <Badge variant="success">{t('billing.currentPlan')}</Badge>}
                  </div>

                  <p className="text-3xl font-extrabold mt-3 text-primary">
                    {plan.priceMonthly.formatted}
                    <span className="text-sm font-normal text-[var(--color-text-muted)]">{t('billing.perMonth')}</span>
                  </p>

                  <ul className="mt-6 space-y-3 text-xs sm:text-sm text-[var(--color-text-muted)]">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2.5">
                        <div className="w-5 h-5 rounded-full bg-[var(--color-success-bg)] text-[var(--color-success-text)] flex items-center justify-center flex-shrink-0">
                          <Check size={12} />
                        </div>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-4 border-t border-[var(--color-border)]">
                  <ChangePlanButton currentPlanId={subscription.plan} />
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};
