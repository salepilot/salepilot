import React, { useState } from 'react';
import { Button, Dialog, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import type { SubscriptionViewModel } from '../api/mappers';
import { useCancelSubscription, useReactivateSubscription, useRequestTrialExtension } from '../api/useBilling';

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
  const extend = useRequestTrialExtension();

  const fail = (error: unknown) => showError(withRequestId(t('billing.actions.error'), error, t('errors.requestId')));

  const canCancel = subscription.status === 'active' && !subscription.cancelAtPeriodEnd;
  const canReactivate = subscription.cancelAtPeriodEnd || subscription.status === 'canceled';
  const canExtend = subscription.status === 'trialing' && subscription.trialExtensionAvailable;

  if (!canCancel && !canReactivate && !canExtend) return null;

  return (
    <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--color-border)]">
      {canExtend && (
        <Button
          variant="outline"
          size="sm"
          isLoading={extend.isPending}
          onClick={() => extend.mutate(undefined, { onSuccess: () => showSuccess(t('billing.actions.extended')), onError: fail })}
        >
          {t('billing.actions.extend')}
        </Button>
      )}
      {canReactivate && (
        <Button
          variant="outline"
          size="sm"
          isLoading={reactivate.isPending}
          onClick={() => reactivate.mutate(undefined, { onSuccess: () => showSuccess(t('billing.actions.reactivated')), onError: fail })}
        >
          {t('billing.actions.reactivate')}
        </Button>
      )}
      {canCancel && (
        <Button variant="ghost" size="sm" className="text-[var(--color-danger-text)]" onClick={() => setConfirmCancel(true)}>
          {t('billing.actions.cancel')}
        </Button>
      )}

      <Dialog isOpen={confirmCancel} onClose={() => setConfirmCancel(false)} maxWidth="sm" title={t('billing.actions.cancelTitle')} description={t('billing.actions.cancelBody')}>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setConfirmCancel(false)}>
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
            {t('billing.actions.cancelConfirm')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
