import { Icon } from '../atoms/Icon';
import React, { useState } from 'react';
import { Check, CreditCard } from 'lucide-react';
import { Button, Badge, Skeleton } from '../atoms';
import { Dialog } from './Dialog';
import { usePlanCatalog, PLAN_ID_PREFIX, REQUIRED_PLAN, type PaidPlanKey } from '@/shared/entitlements';
import { useTranslation, formatCurrencyCOP, translateKey } from '@/shared/i18n';
import { PaymentCheckoutModal } from './PaymentCheckoutModal';
import { PLAN_LIMIT_KEYS, PLAN_FEATURE_KEYS } from './planLabels.constants';

interface PlanGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  requiredPlanName?: string;
  featureName?: string;
}

const planKeyFromName = (name: string): PaidPlanKey => {
  const lower = name.toLowerCase();
  return lower.includes('negocio') || lower.includes('business') ? 'business' : 'pro';
};

/** Invita a mejorar el plan. Nombre, precio y límites vienen del servidor. */
export const PlanGateModal: React.FC<PlanGateModalProps> = ({ isOpen, onClose, requiredPlanName = REQUIRED_PLAN.pro, featureName }) => {
  const { t } = useTranslation();
  const [showCheckout, setShowCheckout] = useState(false);
  const { data: plans, isLoading } = usePlanCatalog();

  const targetKey = planKeyFromName(requiredPlanName);
  const target = plans?.find((plan) => plan.id === `${PLAN_ID_PREFIX}${targetKey}`);

  return (
    <>
      <PaymentCheckoutModal
        isOpen={showCheckout}
        onClose={() => {
          setShowCheckout(false);
          onClose();
        }}
        targetPlan={targetKey}
      />

      <Dialog
        isOpen={isOpen && !showCheckout}
        onClose={onClose}
        maxWidth="md"
        title={t('billing.gate.title', { feature: featureName ?? t('billing.gate.defaultFeature') })}
        description={t('billing.gate.body')}
      >
        {isLoading ? (
          <div role="status" aria-busy="true" className="space-y-2">
            <span className="sr-only">{t('common.loading')}</span>
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        ) : target ? (
          <div className="space-y-4">
            <div className="p-4 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)] space-y-2">
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-bold text-sm text-[var(--color-text)]">{t('billing.planName', { name: target.name })}</span>
                <span className="text-base font-bold text-[var(--color-text)]">
                  {formatCurrencyCOP(target.priceCopMonth)}
                  <span className="text-xs font-normal text-[var(--color-text-muted)]">{t('billing.gate.perMonth')}</span>
                </span>
              </div>
              {target.regularPriceCopMonth !== target.priceCopMonth && (
                <p className="text-xs text-[var(--color-text-muted)]">
                  {t('billing.thenMonthly', { months: target.launchMonths, price: formatCurrencyCOP(target.regularPriceCopMonth) })}
                </p>
              )}
              <Badge variant="warning">{t('billing.gate.required', { plan: target.name })}</Badge>
              <ul className="space-y-1.5 text-xs text-[var(--color-text-muted)] pt-1">
                {PLAN_LIMIT_KEYS.filter((key) => target.limits[key.metric] !== undefined).map((key) => (
                  <li key={key.metric} className="flex items-center gap-2">
                    <Check size={14} aria-hidden="true" className="text-[var(--color-success-text)] shrink-0" />
                    <span>
                      {translateKey(key.label)}: {target.limits[key.metric]}
                    </span>
                  </li>
                ))}
                {PLAN_FEATURE_KEYS.filter((key) => target.features[key.feature]).map((key) => (
                  <li key={key.feature} className="flex items-center gap-2">
                    <Check size={14} aria-hidden="true" className="text-[var(--color-success-text)] shrink-0" />
                    <span>{translateKey(key.label)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <Button variant="primary" fullWidth onClick={() => setShowCheckout(true)}>
                <CreditCard size={16} aria-hidden="true" className="mr-1.5" /> {t('billing.gate.upgrade', { plan: target.name })}
              </Button>
              <Button variant="ghost" fullWidth onClick={onClose}><Icon name="X" size="sm" />
                {t('billing.gate.keep')}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" fullWidth onClick={onClose}><Icon name="X" size="sm" />
            {t('billing.gate.close')}
          </Button>
        )}
      </Dialog>
    </>
  );
};
