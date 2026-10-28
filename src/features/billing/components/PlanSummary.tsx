import React from 'react';
import { CreditCard } from 'lucide-react';
import { Card, Badge } from '@/shared/ui';
import { useTranslation, formatDate } from '@/shared/i18n';
import type { SubscriptionViewModel, PlanViewModel } from '../api/mappers';
import { STATUS_LABEL } from '../api/billing.constants';
import { ChangePlanButton } from './ChangePlanButton';
import { SubscriptionActions } from './SubscriptionActions';

interface PlanSummaryProps {
  subscription: SubscriptionViewModel;
  plans: PlanViewModel[];
  canManageBilling: boolean;
}

/** Siguiente plan de pago al que se puede pasar (el servidor valida el cambio). */
const nextPlan = (current: SubscriptionViewModel['plan'], plans: PlanViewModel[]): PlanViewModel | undefined =>
  plans.find((plan) => plan.id === (current === 'free' ? 'pro' : current === 'pro' ? 'business' : undefined));

export const PlanSummary: React.FC<PlanSummaryProps> = ({ subscription, plans, canManageBilling }) => {
  const { t } = useTranslation();
  const currentPlan = plans.find((plan) => plan.id === subscription.plan);
  const isTrial = subscription.status === 'trialing';
  const upgradeTarget = nextPlan(subscription.plan, plans);

  const description = isTrial
    ? subscription.trialEndsAt
      ? t('billing.trialDescription', { date: formatDate(subscription.trialEndsAt) })
      : t('billing.trialDescriptionNoDate')
    : subscription.currentPeriodEnd
      ? t('billing.renewal', { date: formatDate(subscription.currentPeriodEnd) })
      : t('billing.renewalUnknown');

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <CreditCard size={18} aria-hidden="true" className="text-[var(--color-primary)]" />
            <h2 className="text-lg font-bold text-[var(--color-text)]">{t('billing.planName', { name: currentPlan?.name ?? subscription.plan })}</h2>
            <Badge variant={isTrial ? 'success' : 'info'}>{t(STATUS_LABEL[subscription.status])}</Badge>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">{description}</p>
          {subscription.cancelAtPeriodEnd && <p className="text-xs text-[var(--color-warning-text)]">{t('billing.cancelScheduled')}</p>}
        </div>

        {canManageBilling && upgradeTarget && <ChangePlanButton target={upgradeTarget} />}
      </div>

      {canManageBilling && <SubscriptionActions subscription={subscription} />}
    </Card>
  );
};
