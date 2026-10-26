import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, PaymentCheckoutModal } from '@/shared/ui';
import type { SubscriptionPlan } from '@/shared/api';

interface ChangePlanButtonProps {
  currentPlanId: string;
}

export const ChangePlanButton: React.FC<ChangePlanButtonProps> = ({ currentPlanId }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const targetPlan: SubscriptionPlan = currentPlanId === 'pro' ? 'business' : 'pro';

  return (
    <>
      <PaymentCheckoutModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        targetPlan={targetPlan}
      />

      <Button
        variant="primary"
        size="sm"
        onClick={() => setIsModalOpen(true)}
        className="w-full sm:w-auto text-xs whitespace-nowrap shadow-sm"
      >
        <Sparkles size={14} className="mr-1.5" /> Cambiar / Actualizar Plan
      </Button>
    </>
  );
};
