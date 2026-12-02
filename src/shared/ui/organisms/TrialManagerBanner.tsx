import React from 'react';
import { BANNER_IDS, useDismissedBanner, type BannerId } from '@/shared/hooks/useDismissedBanner';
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
  /** Identidad del cierre: cambia al entrar en la ventana urgente, así el aviso reaparece. */
  bannerId?: BannerId;
}

/** Días finales del periodo pagado en que el aviso reaparece aunque se haya cerrado (PROPUESTA ajustable). */
const URGENT_DAYS = 3;

/**
 * Aviso de estado de la cuenta. La prueba en curso NO sale aquí: la muestra la tarjeta de plan
 * del pie de navegación. Lo que muestra depende solo del estado que informa el servidor.
 * Los avisos informativos (plan gratuito, cancelación programada, cancelada con tiempo pagado) se cierran
 * durante la sesión del panel (en memoria); los de cancelación reaparecen en los últimos días.
 * Pago pendiente, prueba vencida y cuenta sin acceso no se cierran.
 */
export const TrialBanner: React.FC = () => {
  const { t } = useTranslation();
  const { status, cancelAtPeriodEnd, periodDaysRemaining } = useTrial();
  const canManage = useCan('billing:manage').allowed;
  const urgent = periodDaysRemaining <= URGENT_DAYS;
  const dismissals: Record<BannerId, readonly [boolean, () => void]> = {
    [BANNER_IDS.freePlan]: useDismissedBanner(BANNER_IDS.freePlan),
    [BANNER_IDS.scheduledCancellation]: useDismissedBanner(BANNER_IDS.scheduledCancellation),
    [BANNER_IDS.scheduledCancellationUrgent]: useDismissedBanner(BANNER_IDS.scheduledCancellationUrgent),
    [BANNER_IDS.canceledGrace]: useDismissedBanner(BANNER_IDS.canceledGrace),
    [BANNER_IDS.canceledGraceUrgent]: useDismissedBanner(BANNER_IDS.canceledGraceUrgent),
  };

  const spec = ((): BannerSpec | null => {
    switch (status) {
      case 'active':
        return cancelAtPeriodEnd
          ? { tone: 'warning', icon: <AlertTriangle className="w-4 h-4" />, message: t('banner.scheduledCancellation'), cta: 'banner.reactivate', action: BANNER_ACTION.reactivate, dismissible: true, bannerId: urgent ? BANNER_IDS.scheduledCancellationUrgent : BANNER_IDS.scheduledCancellation }
          : null;
      case 'past_due':
        return { tone: 'danger', icon: <CreditCard className="w-4 h-4" />, message: t('banner.paymentPending'), cta: 'banner.updateMethod', action: BANNER_ACTION.updatePayment, dismissible: false };
      case 'canceled':
        return { tone: 'neutral', icon: <AlertTriangle className="w-4 h-4" />, message: t('banner.subscriptionCanceled'), cta: 'banner.reactivatePlan', action: BANNER_ACTION.reactivate, dismissible: periodDaysRemaining > 0, bannerId: urgent ? BANNER_IDS.canceledGraceUrgent : BANNER_IDS.canceledGrace };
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
        return { tone: 'subtle', icon: <Sparkles className="w-4 h-4" />, message: t('banner.freePlan'), cta: 'banner.upgrade', action: BANNER_ACTION.upgrade, dismissible: true, bannerId: BANNER_IDS.freePlan };
      default:
        return null;
    }
  })();

  if (!spec) return null;
  const [isDismissed, dismiss] = spec.bannerId ? dismissals[spec.bannerId] : [false, undefined];
  if (spec.dismissible && isDismissed) return null;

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
      {...(spec.dismissible && dismiss ? { onDismiss: dismiss, dismissLabel: t('banner.close') } : {})}
    />
  );
};

// Nombre histórico que usa el Layout.
export const TrialManagerBanner = TrialBanner;
