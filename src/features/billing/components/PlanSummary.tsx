import React from 'react';
import { CreditCard } from 'lucide-react';
import { Card, Badge } from '@/shared/ui';
import type { SubscriptionViewModel, PlanViewModel } from '../api/mappers';
import { ChangePlanButton } from './ChangePlanButton';

interface PlanSummaryProps {
  subscription: SubscriptionViewModel;
  plans: PlanViewModel[];
  canManageBilling: boolean;
}

export const PlanSummary: React.FC<PlanSummaryProps> = ({ subscription, plans, canManageBilling }) => {
  const currentPlan = plans.find((p) => p.id === subscription.plan) || plans[0];
  const isTrial = subscription.status === 'trialing';

  return (
    <Card className="bg-gradient-to-br from-indigo-50/80 via-white to-purple-50/40 border-indigo-100 p-6 space-y-4 shadow-sm">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs">
              <CreditCard size={18} />
            </span>
            <h2 className="text-lg font-bold text-[var(--color-text)]">
              Plan Actual: {currentPlan?.name || subscription.plan.toUpperCase()}
            </h2>
            <Badge variant={isTrial ? 'success' : 'info'}>
              {isTrial ? 'Prueba Gratuita Activa' : subscription.status.toUpperCase()}
            </Badge>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            {isTrial
              ? 'Disfruta de todas las características Pro durante tu periodo de prueba de 14 días.'
              : `Suscripción activa. Próxima renovación: ${subscription.currentPeriodEnd ? subscription.currentPeriodEnd.toLocaleDateString() : 'N/A'}.`}
          </p>
        </div>

        {canManageBilling && (
          <ChangePlanButton currentPlanId={subscription.plan} />
        )}
      </div>
    </Card>
  );
};
