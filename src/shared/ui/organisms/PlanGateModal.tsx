import React, { useState } from 'react';
import { Lock, Check, X, CreditCard } from 'lucide-react';
import { Button, Card, Badge } from '../atoms';
import { PLAN_CONFIGS } from '@/shared/entitlements';
import type { SubscriptionPlan } from '@/shared/api';
import { PaymentCheckoutModal } from './PaymentCheckoutModal';

interface PlanGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  requiredPlanName?: string;
  featureName?: string;
}

export const PlanGateModal: React.FC<PlanGateModalProps> = ({
  isOpen,
  onClose,
  requiredPlanName = 'Pro',
  featureName = 'Esta función'
}) => {
  const [showCheckout, setShowCheckout] = useState(false);

  if (!isOpen) return null;

  const targetPlanKey: SubscriptionPlan = requiredPlanName.toLowerCase().includes('negocio') || requiredPlanName.toLowerCase().includes('business')
    ? 'business'
    : 'pro';

  const targetPlan = PLAN_CONFIGS[targetPlanKey];

  return (
    <>
      <PaymentCheckoutModal
        isOpen={showCheckout}
        onClose={() => {
          setShowCheckout(false);
          onClose();
        }}
        targetPlan={targetPlanKey}
      />

      {!showCheckout && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <Card className="w-full max-w-sm sm:max-w-md p-6 relative shadow-2xl">
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] rounded-full hover:bg-[var(--color-surface-hover)] cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] mx-auto flex items-center justify-center shadow-inner">
                <Lock size={22} />
              </div>

              <div>
                <Badge variant="warning" className="mb-2">
                  Plan {targetPlan.name} Requerido
                </Badge>
                <h2 className="text-xl font-extrabold text-[var(--color-text)]">
                  Desbloquea {featureName}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                  Tu plan actual o periodo de prueba ha alcanzado el límite para esta función. Actualiza tu suscripción para continuar sin interrupciones.
                </p>
              </div>

              <div className="p-4 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)] text-left space-y-2 mt-2">
                <div className="flex justify-between items-baseline">
                  <span className="font-bold text-sm text-[var(--color-text)]">Plan {targetPlan.name}</span>
                  <span className="text-base font-extrabold text-[var(--color-text)]">{targetPlan.price}<span className="text-xs font-normal text-[var(--color-text-muted)]">/mes</span></span>
                </div>
                <ul className="space-y-1.5 text-xs text-[var(--color-text-muted)] pt-1">
                  {targetPlan.features.map(f => (
                    <li key={f} className="flex items-center gap-2">
                      <Check size={14} className="text-[var(--color-success-text)] flex-shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 space-y-2">
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => setShowCheckout(true)}
                  className="shadow-md"
                >
                  <CreditCard size={16} className="mr-1.5" /> Mejorar al Plan {targetPlan.name}
                </Button>
                <Button
                  variant="ghost"
                  fullWidth
                  onClick={onClose}
                  className="text-xs !py-2"
                >
                  Continuar con mi plan actual
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </>
  );
};
