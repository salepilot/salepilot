import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, AlertTriangle, ArrowRight, X, CreditCard, RefreshCw, Sparkles } from 'lucide-react';
import { useTrial, PLANS_PATH, PLAN_EVENTS } from '@/shared/entitlements';
import { analytics } from '@/shared/analytics';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { BANNER_ACTION, BANNER_TONE_CLASS, trialToneClass } from './trialBanner.styles';

interface BannerSpec {
  tone: string;
  icon: React.ReactNode;
  message: React.ReactNode;
  cta: TranslationKey;
  action: string;
  dismissible: boolean;
}

const LINK_CLASS = 'inline-flex items-center gap-1 min-h-11 px-3 text-xs font-bold rounded-lg bg-[var(--color-surface)] text-[var(--color-text)] shrink-0';

/**
 * Aviso de estado del plan. Lo que muestra depende solo del estado que informa el servidor;
 * cerrar el aviso solo lo oculta en esta pantalla (no se guarda nada en el navegador).
 */
export const TrialBanner: React.FC = () => {
  const { t } = useTranslation();
  const { status, daysRemaining, urgency, cancelAtPeriodEnd } = useTrial();
  const [isDismissed, setIsDismissed] = useState(false);

  // La prueba dura máximo 3 días: el aviso fijo es el día antes del vencimiento y el último día.
  const isMilestone = daysRemaining <= 1;

  const spec = ((): BannerSpec | null => {
    switch (status) {
      case 'active':
        return cancelAtPeriodEnd
          ? { tone: BANNER_TONE_CLASS.warning, icon: <AlertTriangle className="w-4 h-4" />, message: t('banner.scheduledCancellation'), cta: 'banner.reactivate', action: BANNER_ACTION.reactivate, dismissible: false }
          : null;
      case 'past_due':
        return { tone: BANNER_TONE_CLASS.danger, icon: <CreditCard className="w-4 h-4" />, message: t('banner.paymentPending'), cta: 'banner.updateMethod', action: BANNER_ACTION.updatePayment, dismissible: false };
      case 'canceled':
        return { tone: BANNER_TONE_CLASS.neutral, icon: <AlertTriangle className="w-4 h-4" />, message: t('banner.subscriptionCanceled'), cta: 'banner.reactivatePlan', action: BANNER_ACTION.reactivate, dismissible: false };
      case 'trial_expired':
        return {
          tone: BANNER_TONE_CLASS.warning,
          icon: <AlertTriangle className="w-4 h-4" />,
          message: (
            <>
              <strong>{t('banner.trialExpired')}</strong> {t('banner.trialExpiredDesc')}
            </>
          ),
          cta: 'banner.viewOptions',
          action: BANNER_ACTION.choosePlan,
          dismissible: false,
        };
      case 'free':
        return { tone: BANNER_TONE_CLASS.subtle, icon: <Sparkles className="w-4 h-4" />, message: t('banner.freePlan'), cta: 'banner.upgrade', action: BANNER_ACTION.upgrade, dismissible: true };
      case 'trialing': {
        const text = daysRemaining <= 0 ? t('banner.lastTrialDay') : daysRemaining === 1 ? t('banner.oneDayTrialRemaining') : t('banner.trialRemaining', { days: daysRemaining });
        return {
          tone: trialToneClass(urgency),
          icon: <Clock className="w-4 h-4" />,
          message: (
            <>
              <strong>{text}</strong> {t('banner.proFeaturesEnabled')}
            </>
          ),
          cta: 'banner.improve',
          action: BANNER_ACTION.click,
          dismissible: !isMilestone,
        };
      }
      default:
        return null;
    }
  })();

  if (!spec) return null;
  if (isDismissed && spec.dismissible) return null;

  return (
    <div role="status" className={`${spec.tone} px-3 sm:px-6 py-1 flex items-center justify-between gap-2 text-xs sm:text-sm font-medium`}>
      <div className="flex items-center gap-2 min-w-0">
        <span aria-hidden="true" className="shrink-0">
          {spec.icon}
        </span>
        <span>{spec.message}</span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Link to={PLANS_PATH} onClick={() => analytics.track(PLAN_EVENTS.upgradeClicked, { action: spec.action })} className={LINK_CLASS}>
          <span>{t(spec.cta)}</span>
          {status === 'canceled' || cancelAtPeriodEnd ? <RefreshCw className="w-3 h-3" aria-hidden="true" /> : <ArrowRight className="w-3 h-3" aria-hidden="true" />}
        </Link>
        {spec.dismissible && (
          <button type="button" onClick={() => setIsDismissed(true)} aria-label={t('banner.close')} className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-md">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};

// Nombre histórico que usa el Layout.
export const TrialManagerBanner = TrialBanner;
