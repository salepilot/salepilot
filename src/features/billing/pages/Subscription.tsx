import React, { useId, useState } from 'react';
import { AlertBanner, Button, Skeleton, ErrorState, EmptyState, Icon, PageHeader } from '@/shared/ui';
import { useOnlineStatus } from '@/shared/hooks';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { useTranslation } from '@/shared/i18n';
import { useSubscription, usePlans, useEntitlements } from '../api/useBilling';
import type { BillingInterval } from '../api/mappers';
import { CHANGE_MODE, DEFAULT_INTERVAL, INTERVAL } from '../api/billing.constants';
import { BillingIntervalToggle, CurrentPlanSummary, InvoiceList, PlanCard } from '../components';

export const SubscriptionPage = () => {
  const { t } = useTranslation();
  const { user } = useRBAC();
  const role = user?.role;
  const canRead = role ? can(role, 'billing:read') : false;
  const canManageBilling = role ? can(role, 'billing:manage') : false;
  const plansTitleId = useId();
  const isOnline = useOnlineStatus();
  const [interval, setInterval] = useState<BillingInterval>(DEFAULT_INTERVAL);

  const subscriptionQuery = useSubscription();
  const plansQuery = usePlans();
  const entitlementsQuery = useEntitlements();

  const subscription = subscriptionQuery.data;
  const entitlements = entitlementsQuery.data;
  const isLoading = subscriptionQuery.isLoading || plansQuery.isLoading || entitlementsQuery.isLoading;
  const loadError = subscriptionQuery.error ?? entitlementsQuery.error ?? plansQuery.error;

  if (!canRead) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-4`}>
        <PageHeader title={t('billing.title')} description={t('billing.subtitle')} />
        <ErrorState title={t('billing.restrictedAccess')} message={t('billing.noPermissionDesc')} />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.wide} space-y-6`}>
        <span className="sr-only">{t('common.loading')}</span>
        <PageHeader title={t('billing.title')} description={t('billing.subtitle')} />
        <div className={RESPONSIVE_GRID.plans}>
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (loadError || !subscription || !entitlements) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-4`}>
        <PageHeader title={t('billing.title')} description={t('billing.subtitle')} />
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
  // El servidor decide cómo se cambia de plan y a cuáles; aquí solo se refleja.
  const { planChange } = subscription.capabilities;
  const changeMode = planChange.mode;
  // El cambio entre planes de pago conserva el periodo de cobro de la suscripción: el contrato no permite cambiarlo ahí.
  const isChange = changeMode === CHANGE_MODE.change;
  const shownInterval = isChange ? (subscription.billingInterval ?? DEFAULT_INTERVAL) : interval;
  const currentPlan = plans.find((plan) => plan.id === subscription.plan);
  const paidPlans = plans.filter((plan) => plan.priceMonthly.amount > 0);

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-8 pb-24`}>
      <PageHeader title={t('billing.title')} description={t('billing.subtitle')} />

      {!isOnline && (
        <AlertBanner variant="warning" title={t('errors.offlineTitle')} description={t('billing.offlineDesc')}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void subscriptionQuery.refetch();
              void entitlementsQuery.refetch();
              void plansQuery.refetch();
            }}
          >
            <Icon name="RefreshCw" size={14} />
            <span>{t('common.retry')}</span>
          </Button>
        </AlertBanner>
      )}

      {currentPlan && <CurrentPlanSummary plan={currentPlan} subscription={subscription} entitlements={entitlements} canManageBilling={canManageBilling} isOffline={!isOnline} />}

      <section aria-labelledby={plansTitleId} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={plansTitleId} className="text-lg font-bold text-[var(--color-text)]">
            {t('billing.availablePlans')}
          </h2>
          {isChange ? (
            <p className="text-xs text-[var(--color-text-muted)]">{t('billing.interval.fixed', { period: t(shownInterval === INTERVAL.year ? 'billing.periodYear' : 'billing.periodMonth') })}</p>
          ) : (
            paidPlans[0] && <BillingIntervalToggle value={interval} onChange={setInterval} annualDiscountPercent={paidPlans[0].annualDiscountPercent} />
          )}
        </div>

        {plans.length === 0 ? (
          <EmptyState
            title={t('billing.plansEmpty')}
            actionLabel={t('common.retry')}
            actionIcon={<Icon name="RefreshCw" size={16} />}
            onAction={() => void plansQuery.refetch()}
          />
        ) : (
          <ul className={RESPONSIVE_GRID.plans}>
            {plans.map((plan) => (
              <li key={plan.id}>
                <PlanCard
                  plan={plan}
                  isCurrent={subscription.plan === plan.id}
                  changeEffect={planChange.targets.find((target) => target.plan === plan.id)?.effect ?? null}
                  canManageBilling={canManageBilling}
                  changeMode={changeMode}
                  interval={shownInterval}
                  currentPeriodEnd={subscription.currentPeriodEnd}
                  currentPlan={currentPlan}
                  isOffline={!isOnline}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {canManageBilling ? <InvoiceList /> : <p className="text-xs text-[var(--color-text-muted)]">{t('billing.invoices.managersOnly')}</p>}
    </div>
  );
};
