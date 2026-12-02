import React, { useState } from 'react';
import { Button, Dialog, Icon, PaymentCheckoutModal, useToast } from '@/shared/ui';
import { useTranslation, formatDate } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import type { SubscriptionViewModel } from '../api/mappers';
import { DAY_MS, RENEWAL_WINDOW_DAYS } from '../api/billing.constants';
import { useCancelSubscription, useReactivateSubscription } from '../api/useBilling';

interface SubscriptionActionsProps {
  subscription: SubscriptionViewModel;
}

/** Acciones de la suscripción. El servidor decide si proceden; aquí solo se ofrecen. */
export const SubscriptionActions: React.FC<SubscriptionActionsProps> = ({ subscription }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);
  const cancel = useCancelSubscription();
  const reactivate = useReactivateSubscription();

  const fail = (error: unknown) => showError(withRequestId(t('billing.actions.error'), error, t('errors.requestId')));

  const canCancel = subscription.status === 'active' && !subscription.cancelAtPeriodEnd;
  const canReactivate = subscription.cancelAtPeriodEnd && (subscription.status === 'active' || subscription.status === 'past_due');
  // Renovar es pagar el periodo siguiente del plan que sigue (el actual o el de una bajada programada). La hora es la del servidor.
  const renewTarget = subscription.pendingPlan ?? subscription.plan;
  const msToEnd = subscription.currentPeriodEnd ? subscription.currentPeriodEnd.getTime() - subscription.serverTime.getTime() : null;
  const inRenewalWindow = subscription.status === 'active' && msToEnd !== null && msToEnd <= RENEWAL_WINDOW_DAYS * DAY_MS;
  const canRenew = renewTarget !== 'free' && subscription.billingInterval !== null && (subscription.status === 'past_due' || inRenewalWindow);

  if (!canCancel && !canReactivate && !canRenew) return null;

  return (
    <div className="flex flex-wrap gap-2 pt-3">
      {canRenew && (
        <>
          <Button variant="primary" size="sm" onClick={() => setIsRenewing(true)}>
            <Icon name="RefreshCw" size={16} />
            {t('billing.actions.renew')}
          </Button>
          <PaymentCheckoutModal isOpen={isRenewing} onClose={() => setIsRenewing(false)} targetPlan={renewTarget} interval={subscription.billingInterval ?? 'month'} />
        </>
      )}
      {canReactivate && (
        <Button
          variant="outline"
          size="sm"
          isLoading={reactivate.isPending}
          onClick={() => reactivate.mutate(undefined, { onSuccess: () => showSuccess(t('billing.actions.reactivated')), onError: fail })}
        >
          <Icon name="RotateCcw" size={16} />
          {t('billing.actions.reactivate')}
        </Button>
      )}
      {canCancel && (
        <Button variant="ghost" size="sm" className="text-[var(--color-danger-text)]" onClick={() => setConfirmCancel(true)}>
          <Icon name="CircleX" size={16} />
          {t('billing.actions.cancel')}
        </Button>
      )}

      <Dialog
        isOpen={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        dismissible={false}
        maxWidth="sm"
        title={t('billing.actions.cancelTitle')}
        description={subscription.currentPeriodEnd ? t('billing.actions.cancelBodyDate', { date: formatDate(subscription.currentPeriodEnd) }) : t('billing.actions.cancelBody')}
      >
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="outline" onClick={() => setConfirmCancel(false)} disabled={cancel.isPending}>
            <Icon name="ArrowLeft" size={16} />
            {t('billing.actions.cancelKeep')}
          </Button>
          <Button
            variant="danger"
            isLoading={cancel.isPending}
            onClick={() =>
              cancel.mutate(undefined, {
                onSuccess: () => {
                  setConfirmCancel(false);
                  showSuccess(t('billing.actions.cancelled'));
                },
                onError: fail,
              })
            }
          >
            <Icon name="CircleX" size={16} />
            {t('billing.actions.cancelConfirm')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
