import React, { useId, useState } from 'react';
import { AlertBanner, Skeleton, ErrorState, EmptyState, Icon, PageHeader } from '@/shared/ui';
import { useOnlineStatus } from '@/shared/hooks';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { PLANS_SECTION_ID, useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { useTranslation } from '@/shared/i18n';
import { useSubscription, usePlans, useEntitlements } from '../api/useBilling';
import type { BillingInterval } from '../api/mappers';
import { ALL_PAID_TARGETS, CHANGE_MODE, DEFAULT_INTERVAL, INTERVAL, UPGRADE_TARGETS } from '../api/billing.constants';
import { BannerLine, useLandingBanners } from '@/shared/marketing';
import { BillingIntervalToggle, CheckoutReturnBanner, CurrentPlanSummary, InvoiceList, PlanCard } from '../components';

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
  const pricingBanners = useLandingBanners('pricing');

  const subscription = subscriptionQuery.data;
  const entitlements = entitlementsQuery.data;
  const isLoading = subscriptionQuery.isLoading || plansQuery.isLoading || entitlementsQuery.isLoading;
  const loadError = subscriptionQuery.error ?? entitlementsQuery.error ?? plansQuery.error;

  if (!canRead) {
    return (
      <div className={PAGE_WIDTH_CLASSES.wide}>
        <div role="alert" className="flex flex-col items-center text-center p-8 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)]">
          <Icon name="ShieldAlert" size={28} className="text-[var(--color-danger)] mb-3" />
          <h1 className="text-lg font-bold text-[var(--color-text)]">{t('billing.restrictedAccess')}</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-md">{t('billing.noPermissionDesc')}</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.wide} space-y-8`}>
        <span className="sr-only">{t('common.loading')}</span>
        <PageHeader title={t('billing.title')} description={t('billing.subtitle')} />
        <Skeleton className="h-72 w-full rounded-2xl sm:h-64" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-full max-w-72" />
          <div className={RESPONSIVE_GRID.plans}>
            <Skeleton className="h-120 rounded-2xl" />
            <Skeleton className="h-120 rounded-2xl" />
            <Skeleton className="h-120 rounded-2xl" />
          </div>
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
  const changeMode = subscription.plan !== 'free' && subscription.status === 'active' ? CHANGE_MODE.change : CHANGE_MODE.checkout;
  // El cambio entre planes de pago conserva el periodo de cobro de la suscripción: el contrato no permite cambiarlo ahí.
  const isChange = changeMode === CHANGE_MODE.change;
  const shownInterval = isChange ? (subscription.billingInterval ?? DEFAULT_INTERVAL) : interval;
  const currentPlan = plans.find((plan) => plan.id === subscription.plan);
  // Con un plan de pago activo se ofrece cambiar; con el periodo vencido (gracia) solo renovar el que sigue; sin suscripción vigente
  // (prueba, gratuito, terminada) se puede contratar cualquiera de pago.
  const renewTarget = subscription.pendingPlan ?? subscription.plan;
  const upgradeTargets =
    subscription.plan !== 'free' && subscription.status === 'active'
      ? (UPGRADE_TARGETS[subscription.plan] ?? [])
      : subscription.status === 'past_due'
        ? [renewTarget]
        : ALL_PAID_TARGETS;
  const paidPlans = plans.filter((plan) => plan.priceMonthly.amount > 0);

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-8 pb-24`}>
      <PageHeader title={t('billing.title')} description={t('billing.subtitle')} />

      {!isOnline && <AlertBanner variant="warning" title={t('billing.offlineTitle')} description={t('billing.offlineDesc')} />}

      <CheckoutReturnBanner />

      {pricingBanners.data?.map((banner) => (
        <BannerLine key={banner.id} banner={banner} className="rounded-xl" />
      ))}

      {currentPlan && <CurrentPlanSummary plan={currentPlan} subscription={subscription} entitlements={entitlements} canManageBilling={canManageBilling} />}

      <section id={PLANS_SECTION_ID} aria-labelledby={plansTitleId} className="scroll-mt-20 space-y-4">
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
                  upgradeTarget={upgradeTargets.includes(plan.id)}
                  canManageBilling={canManageBilling}
                  disabled={!isOnline}
                  changeMode={changeMode}
                  interval={shownInterval}
                  currentPlan={subscription.plan}
                  currentPeriodEnd={subscription.currentPeriodEnd}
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
