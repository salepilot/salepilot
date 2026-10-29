import React, { useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, Dialog, PaymentCheckoutModal, useToast } from '@/shared/ui';
import { newIdempotencyKey } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { useTranslation, formatDate } from '@/shared/i18n';
import type { BillingInterval, PlanViewModel } from '../api/mappers';
import { CHANGE_MODE, PAID_PLAN_ID, type ChangeMode } from '../api/billing.constants';
import { useChangePlan } from '../api/useBilling';

interface ChangePlanButtonProps {
  /** Plan al que se pasa. */
  target: PlanViewModel;
  interval: BillingInterval;
  /** `checkout`: primer pago en la pasarela alojada. `change`: ya tiene un plan de pago; el servidor aplica el cambio. */
  mode: ChangeMode;
}

export const ChangePlanButton: React.FC<ChangePlanButtonProps> = ({ target, interval, mode }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const changePlan = useChangePlan();
  /** Mismo intento = misma clave; se renueva cada vez que se abre el diálogo. */
  const idempotencyKey = useRef(newIdempotencyKey());
  const planId = target.id === 'business' ? PAID_PLAN_ID.business : PAID_PLAN_ID.pro;

  const open = () => {
    idempotencyKey.current = newIdempotencyKey();
    setIsOpen(true);
  };

  const confirm = () =>
    changePlan.mutate(
      { planId, idempotencyKey: idempotencyKey.current },
      {
        onSuccess: ({ mode: appliedMode, effectiveAt }) => {
          setIsOpen(false);
          showSuccess(appliedMode === 'immediate' ? t('billing.change.doneNow', { plan: target.name }) : t('billing.change.doneLater', { plan: target.name, date: formatDate(effectiveAt) }));
        },
        onError: (error) => showError(withRequestId(t('billing.change.error'), error, t('errors.requestId'))),
      },
    );

  return (
    <>
      {mode === CHANGE_MODE.checkout ? (
        <PaymentCheckoutModal isOpen={isOpen} onClose={() => setIsOpen(false)} targetPlan={target.id} interval={interval} />
      ) : (
        <Dialog isOpen={isOpen} onClose={() => setIsOpen(false)} maxWidth="sm" title={t('billing.change.title', { plan: target.name })} description={t('billing.change.body')}>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsOpen(false)} disabled={changePlan.isPending}>
              {t('billing.change.keep')}
            </Button>
            <Button variant="primary" isLoading={changePlan.isPending} onClick={confirm}>
              {t('billing.change.confirm', { plan: target.name })}
            </Button>
          </div>
        </Dialog>
      )}
      <Button variant="primary" size="sm" onClick={open} className="w-full sm:w-auto text-xs">
        <Sparkles size={14} aria-hidden="true" className="mr-1.5" /> {t('billing.changePlanTo', { plan: target.name })}
      </Button>
    </>
  );
};
