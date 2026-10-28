import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, Button } from '@/shared/ui';
import { apiEvents, type PaymentRequiredDetails } from '@/shared/api';
import { Sparkles, ArrowRight } from 'lucide-react';
import { analytics } from '@/shared/analytics';
import { useTranslation } from '@/shared/i18n';
import { DEFAULT_PAYMENT_REASON, PLANS_PATH, PLAN_EVENTS } from './entitlements.constants';

/** Aviso global cuando el servidor responde 402: explica el motivo y lleva a los planes. */
export const UpgradePrompt: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [details, setDetails] = useState<PaymentRequiredDetails | null>(null);

  useEffect(() => {
    const unsubscribe = apiEvents.on('payment_required', (data) => {
      setDetails(data);
      analytics.track(PLAN_EVENTS.upgradeClicked, { reason: data.code || DEFAULT_PAYMENT_REASON, requestId: data.requestId });
    });
    return unsubscribe;
  }, []);

  const close = () => setDetails(null);

  const goToPlans = () => {
    close();
    navigate(PLANS_PATH);
  };

  const code = details?.code;
  const title =
    code === 'trial_expired'
      ? t('entitlements.upgrade.trialExpiredTitle')
      : code === 'plan_limit_reached'
        ? t('entitlements.upgrade.limitTitle')
        : t('entitlements.upgrade.featureTitle');

  return (
    <Dialog isOpen={details !== null} onClose={close} title={title} description={details?.message || t('entitlements.upgrade.defaultMessage')}>
      <div className="space-y-4 py-2">
        <div className="p-4 bg-[var(--color-primary-light)] rounded-2xl flex items-start gap-3">
          <Sparkles className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-[var(--color-text)] space-y-1">
            <p className="font-bold">{t('entitlements.upgrade.lead')}</p>
            <p className="text-[var(--color-text-muted)]">
              {code === 'trial_expired' ? t('entitlements.upgrade.trialExpiredBody') : t('entitlements.upgrade.otherBody')}
            </p>
          </div>
        </div>

        {details?.requestId && (
          <p className="text-xs text-[var(--color-text-muted)] text-right">
            {t('errors.requestId')}: {details.requestId}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={close}>
            {t('entitlements.upgrade.close')}
          </Button>
          <Button variant="primary" size="sm" onClick={goToPlans} className="flex items-center gap-1.5">
            <span>{t('entitlements.upgrade.viewPlans')}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
