import React from 'react';
import { Lock, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSubscription } from './SubscriptionContext';
import { Button } from '@/shared/ui';

export interface GateProps {
  feature?: string;
  requiredPlan?: 'pro' | 'business' | string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const Gate: React.FC<GateProps> = ({
  feature,
  requiredPlan = 'Pro',
  fallback,
  children,
}) => {
  const { hasFeature, isFeatureGated } = useSubscription();

  const isAllowed = feature ? hasFeature(feature) : true;

  if (isAllowed) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  const gateInfo = feature ? isFeatureGated(feature) : { requiredPlan, reason: 'Función bloqueada' };
  const planLabel = gateInfo.requiredPlan || requiredPlan;

  return (
    <div
      role="region"
      aria-label="Funcionalidad bloqueada por plan"
      className="p-6 rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)]/60 text-center flex flex-col items-center justify-center space-y-3"
    >
      <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
        <Lock className="w-6 h-6" aria-hidden="true" />
      </div>

      <div className="space-y-1 max-w-md">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--color-primary-light)] text-[var(--color-primary)]">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Incluido en {planLabel}</span>
        </div>
        <h3 className="text-base font-bold text-[var(--color-text)]">
          Desbloquea esta funcionalidad
        </h3>
        <p className="text-xs text-[var(--color-text-muted)]">
          {gateInfo.reason || `Esta función está disponible a partir del Plan ${planLabel}.`}
        </p>
      </div>

      <div className="pt-1">
        <Link to="/subscription">
          <Button variant="primary" size="sm" className="shadow-xs">
            Ver planes y mejorar
          </Button>
        </Link>
      </div>
    </div>
  );
};
