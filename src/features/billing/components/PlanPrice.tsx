import React from 'react';
import { MoneyText } from '@/shared/ui';
import { createMoney } from '@/shared/api/money';
import { useTranslation } from '@/shared/i18n';
import { formatDateTime } from '@/shared/i18n/formatters';
import type { BillingInterval, PlanViewModel } from '../api/mappers';
import { planPricing } from '../api/planPricing';

interface PlanPriceProps {
  plan: PlanViewModel;
  interval: BillingInterval;
}

/** Precio del plan con su letra pequeña (precio de lanzamiento y equivalente mensual), sin cargos ocultos. */
export const PlanPrice: React.FC<PlanPriceProps> = ({ plan, interval }) => {
  const { t } = useTranslation();
  const { price, regularPrice, isYearly, isFree, hasPriceChange } = planPricing(plan, interval);

  return (
    <div className="min-w-0">
      <p className="font-bold text-[var(--color-primary)]">
        {isFree ? (
          <span className="text-2xl">{t('billing.freeTrialName')}</span>
        ) : (
          <>
            <MoneyText amount={price.amount} mode="exact" size="xl" />
            <span className="text-sm font-normal text-[var(--color-text-muted)]">{t(isYearly ? 'billing.perYear' : 'billing.perMonth')}</span>
          </>
        )}
      </p>
      {isFree && plan.trialDays > 0 && <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('billing.freeTrialNote', { count: plan.trialDays })}</p>}
      {hasPriceChange && (
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          {isYearly
            ? t('billing.thenYearly', { price: regularPrice.formatted })
            : t('billing.thenMonthly', { months: plan.launchMonths, price: regularPrice.formatted })}
        </p>
      )}
      {!isFree && plan.promotion && (
        <p className="mt-1 inline-flex max-w-full flex-wrap items-center gap-x-1 rounded-md bg-[var(--color-success-bg)] px-2 py-1 text-xs font-medium text-[var(--color-success-text)]">
          {t('billing.promotion', {
            name: plan.promotion.name,
            percent: plan.promotion.percentOff,
            price: plan.promotion.priceMonthly.formatted,
            until: formatDateTime(plan.promotion.endsAt, { timeStyle: undefined }),
          })}
        </p>
      )}
      {!isFree && isYearly && (
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('billing.annualEquivalent', { price: createMoney(Math.round(price.amount / 12)).formatted })}</p>
      )}
    </div>
  );
};
