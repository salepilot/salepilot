import React from 'react';
import { BANNER_IDS, useDismissedBanner } from '@/shared/hooks/useDismissedBanner';
import { AlertTriangle, ArrowRight, CreditCard, RefreshCw, Sparkles } from 'lucide-react';
import { useTrial, useCan, PLANS_PATH, PLAN_EVENTS } from '@/shared/entitlements';
import { analytics } from '@/shared/analytics';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { LinkButton } from '../atoms/LinkButton';
import { NoticeBar, type NoticeBarTone } from '../molecules/NoticeBar';
import { BANNER_ACTION } from './trialBanner.styles';

interface BannerSpec {
  tone: NoticeBarTone;
  icon: React.ReactNode;
  message: React.ReactNode;
  cta: TranslationKey;
  action: string;
  dismissible: boolean;
}

/**
 * Aviso de estado de la cuenta. La prueba en curso NO sale aquí: la muestra la tarjeta de plan
 * del pie de navegación. Lo que muestra depende solo del estado que informa el servidor;
 * cerrar el aviso lo oculta durante la sesión del panel (en memoria; no se guarda nada en el navegador).
 */
export const TrialBanner: React.FC = () => {
  const { t } = useTranslation();
  const { status, cancelAtPeriodEnd } = useTrial();
  const canManage = useCan('billing:manage').allowed;
  const [isDismissed, dismiss] = useDismissedBanner(BANNER_IDS.freePlan);

  const spec = ((): BannerSpec | null => {
    switch (status) {
      case 'active':
        return cancelAtPeriodEnd
          ? { tone: 'warning', icon: <AlertTriangle className="w-4 h-4" />, message: t('banner.scheduledCancellation'), cta: 'banner.reactivate', action: BANNER_ACTION.reactivate, dismissible: false }
          : null;
      case 'past_due':
        return { tone: 'danger', icon: <CreditCard className="w-4 h-4" />, message: t('banner.paymentPending'), cta: 'banner.updateMethod', action: BANNER_ACTION.updatePayment, dismissible: false };
      case 'canceled':
        return { tone: 'neutral', icon: <AlertTriangle className="w-4 h-4" />, message: t('banner.subscriptionCanceled'), cta: 'banner.reactivatePlan', action: BANNER_ACTION.reactivate, dismissible: false };
      case 'trial_expired':
        return {
          tone: 'warning',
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
        return { tone: 'subtle', icon: <Sparkles className="w-4 h-4" />, message: t('banner.freePlan'), cta: 'banner.upgrade', action: BANNER_ACTION.upgrade, dismissible: true };
      default:
        return null;
    }
  })();

  if (!spec) return null;
  if (isDismissed && spec.dismissible) return null;

  return (
    <NoticeBar
      tone={spec.tone}
      icon={spec.icon}
      message={spec.message}
      role="status"
      action={
        canManage ? (
          <LinkButton
            to={PLANS_PATH}
            onClick={() => analytics.track(PLAN_EVENTS.upgradeClicked, { action: spec.action })}
            variant="secondary"
            size="sm"
          >
            <span>{t(spec.cta)}</span>
            {status === 'canceled' || cancelAtPeriodEnd ? <RefreshCw className="w-3 h-3" aria-hidden="true" /> : <ArrowRight className="w-3 h-3" aria-hidden="true" />}
          </LinkButton>
        ) : undefined
      }
      {...(spec.dismissible ? { onDismiss: dismiss, dismissLabel: t('banner.close') } : {})}
    />
  );
};

// Nombre histórico que usa el Layout.
export const TrialManagerBanner = TrialBanner;
