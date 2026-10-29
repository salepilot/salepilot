import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, PaymentCheckoutModal } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { BillingInterval, PlanViewModel } from '../api/mappers';

interface ChangePlanButtonProps {
  /** Plan al que se pasa; el pago lo completa la pasarela alojada. */
  target: PlanViewModel;
  interval: BillingInterval;
}

export const ChangePlanButton: React.FC<ChangePlanButtonProps> = ({ target, interval }) => {
  const { t } = useTranslation();
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <PaymentCheckoutModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} targetPlan={target.id} interval={interval} />
      <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto text-xs">
        <Sparkles size={14} aria-hidden="true" className="mr-1.5" /> {t('billing.changePlanTo', { plan: target.name })}
      </Button>
    </>
  );
};
