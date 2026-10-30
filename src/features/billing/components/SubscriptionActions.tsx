import React, { useState } from 'react';
import { Button, Dialog, Icon, useToast } from '@/shared/ui';
import { useTranslation, formatDate } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import type { SubscriptionViewModel } from '../api/mappers';
import { useCancelSubscription, useReactivateSubscription } from '../api/useBilling';

interface SubscriptionActionsProps {
  subscription: SubscriptionViewModel;
}

/** Acciones de la suscripción. El servidor decide si proceden; aquí solo se ofrecen. */
export const SubscriptionActions: React.FC<SubscriptionActionsProps> = ({ subscription }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const cancel = useCancelSubscription();
  const reactivate = useReactivateSubscription();

  const fail = (error: unknown) => showError(withRequestId(t('billing.actions.error'), error, t('errors.requestId')));

  const canCancel = subscription.status === 'active' && !subscription.cancelAtPeriodEnd;
  const canReactivate = subscription.cancelAtPeriodEnd || subscription.status === 'canceled';

  if (!canCancel && !canReactivate) return null;

  return (
    <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--color-border)]">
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
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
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
