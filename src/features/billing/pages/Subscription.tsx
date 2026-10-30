import React, { useEffect, useRef, useState } from 'react';
import { Skeleton, ErrorState } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { useTranslation } from '@/shared/i18n';
import { useSubscription, usePlans, useEntitlements } from '../api/useBilling';
import type { BillingInterval } from '../api/mappers';
import { CHANGE_MODE, DEFAULT_INTERVAL, UPGRADE_TARGETS } from '../api/billing.constants';
import { BillingIntervalToggle, InvoiceList, PlanCard } from '../components';
import { ShieldAlert } from 'lucide-react';

export const SubscriptionPage = () => {
  const { t } = useTranslation();
  const { user } = useRBAC();
  const role = user?.role;
  const canRead = role ? can(role, 'billing:read') : false;
  const canManageBilling = role ? can(role, 'billing:manage') : false;
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [interval, setInterval] = useState<BillingInterval>(DEFAULT_INTERVAL);

  const subscriptionQuery = useSubscription();
  const plansQuery = usePlans();
  const entitlementsQuery = useEntitlements();

  const subscription = subscriptionQuery.data;
  const entitlements = entitlementsQuery.data;
  const isLoading = subscriptionQuery.isLoading || plansQuery.isLoading || entitlementsQuery.isLoading;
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
  const changeMode = subscription.plan !== 'free' && subscription.status === 'active' ? CHANGE_MODE.change : CHANGE_MODE.checkout;
  const upgradeTargets = UPGRADE_TARGETS[subscription.plan] ?? [];
  const paidPlans = plans.filter((plan) => plan.priceMonthly.amount > 0);

  return (
    <div className="space-y-8 pb-24 max-w-6xl mx-auto">
      <div>
        <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
          {t('billing.title')}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">{t('billing.subtitle')}</p>
      </div>

      {paidPlans[0] && <BillingIntervalToggle value={interval} onChange={setInterval} annualDiscountPercent={paidPlans[0].annualDiscountPercent} />}

      {plans.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">{t('billing.plansEmpty')}</p>
      ) : (
        <ul className={RESPONSIVE_GRID.plans}>
          {plans.map((plan) => (
            <li key={plan.id}>
              <PlanCard
                plan={plan}
                current={subscription.plan === plan.id ? { subscription, entitlements } : undefined}
                upgradeTarget={upgradeTargets.includes(plan.id)}
                canManageBilling={canManageBilling}
                changeMode={changeMode}
                interval={interval}
              />
            </li>
          ))}
        </ul>
      )}

      {canManageBilling && <InvoiceList />}
    </div>
  );
};
