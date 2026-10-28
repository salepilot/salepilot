import React from 'react';
import { Lock, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSubscription } from './SubscriptionContext';
import { Button } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { PLANS_PATH, REQUIRED_PLAN } from './entitlements.constants';

export interface GateProps {
  feature?: string;
  requiredPlan?: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/** Muestra el contenido solo si el plan (según el servidor) incluye la función. */
export const Gate: React.FC<GateProps> = ({ feature, requiredPlan = REQUIRED_PLAN.pro, fallback, children }) => {
  const { t } = useTranslation();
  const { hasFeature, isFeatureGated, isLoading } = useSubscription();

  if (!feature) return <>{children}</>;
  // Mientras el servidor responde no se muestra el candado para evitar un parpadeo falso.
  if (isLoading) return null;
  if (hasFeature(feature)) return <>{children}</>;
  if (fallback) return <>{fallback}</>;

  const gateInfo = isFeatureGated(feature);
  const planLabel = gateInfo.requiredPlan ?? requiredPlan;

  return (
    <section
      aria-label={t('entitlements.gate.region')}
      className="p-6 rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-center flex flex-col items-center justify-center space-y-3"
    >
      <Lock className="w-6 h-6 text-[var(--color-primary)]" aria-hidden="true" />
      <div className="space-y-1 max-w-md">
        <p className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--color-primary-light)] text-[var(--color-primary)]">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('entitlements.gate.included', { plan: planLabel })}</span>
        </p>
        <h3 className="text-base font-bold text-[var(--color-text)]">{t('entitlements.gate.title')}</h3>
        {gateInfo.reasonKey && <p className="text-xs text-[var(--color-text-muted)]">{t(gateInfo.reasonKey)}</p>}
      </div>
      <Link to={PLANS_PATH}>
        <Button variant="primary" size="sm">
          {t('entitlements.gate.cta')}
        </Button>
      </Link>
    </section>
  );
};
