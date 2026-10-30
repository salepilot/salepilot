import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { SubscriptionStatusChip } from '../molecules/SubscriptionStatusChip';
import type { SubscriptionStatus } from '@/shared/entitlements';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTrial, useCan, PLANS_PATH, PLAN_EVENTS } from '@/shared/entitlements';
import { analytics } from '@/shared/analytics';
import { useTranslation, formatDate } from '@/shared/i18n';
import { usePersistentSelection } from '@/shared/hooks';
import { BANNER_ACTION } from './trialBanner.styles';

interface TrialStatusProps {
  /** `card`: pie del menú lateral (escritorio). `pill`: cabecera (móvil). */
  variant: 'card' | 'pill';
  /** Solo para `card`: menú lateral colapsado. */
  collapsed?: boolean;
}

const SUBSCRIPTION_STATUS_KEY: Record<Exclude<SubscriptionStatus, 'trialing' | 'trial_expired'>, TranslationKey> = {
  active: 'billing.status.active',
  past_due: 'billing.status.past_due',
  canceled: 'billing.status.canceled',
  free: 'billing.status.free',
};

const ACTIVE_STATUS = 'active' as const;

const SUBSCRIPTION_DETAIL_KEY: Record<keyof typeof SUBSCRIPTION_STATUS_KEY, TranslationKey> = {
  active: 'trialStatus.detail.active',
  past_due: 'trialStatus.detail.past_due',
  canceled: 'trialStatus.detail.canceled',
  free: 'trialStatus.detail.free',
};

const SUBSCRIPTION_CTA_KEY: Record<keyof typeof SUBSCRIPTION_STATUS_KEY, TranslationKey> = {
  active: 'trialStatus.cta.active',
  past_due: 'trialStatus.cta.past_due',
  canceled: 'trialStatus.cta.canceled',
  free: 'trialStatus.cta.free',
};

/** Preferencia local: la tarjeta minimizada sigue minimizada entre páginas y sesiones. */
const CARD_STATES = ['expanded', 'minimized'] as const;
const CARD_STORAGE_KEY = 'salepilot.ui.trial-status.card';
const CARD_DETAIL_ID = 'trial-status-card-detail';

const PILL_CLASS =
  'inline-flex items-center gap-1.5 min-h-11 px-3 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-bold text-[var(--color-text)] whitespace-nowrap lg:hidden';
const COLLAPSED_CLASS =
  'flex min-h-[30px] items-center justify-center rounded-lg hover:bg-[var(--color-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';
const CTA_CLASS =
  'inline-flex items-center justify-center min-h-11 px-3 text-xs font-bold rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-contrast)]';
const CARD_TOGGLE_CLASS =
  'flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left hover:bg-[var(--color-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';

/**
 * Estado de la prueba gratuita (patrón de Shopify): tarjeta en el pie del menú lateral en
 * escritorio y pill en el encabezado en móvil. Solo refleja el estado que informa el servidor;
 * el botón aparece solo si el rol puede gestionar el plan. La tarjeta se puede minimizar y la
 * preferencia se recuerda en `localStorage`.
 */
export const TrialStatus: React.FC<TrialStatusProps> = ({ variant, collapsed = false }) => {
  const { t } = useTranslation();
  const { status, daysRemaining, periodDaysRemaining, trialEndsAt } = useTrial();
  const canManage = useCan('billing:manage').allowed;
  const [cardState, setCardState] = usePersistentSelection(CARD_STORAGE_KEY, CARD_STATES, 'expanded');
  const isCardExpanded = cardState === 'expanded';

  const isTrialing = status === 'trialing';
  if (!status) return null;

  const subscriptionStatus = status === 'trialing' || status === 'trial_expired' ? null : status;
  // Cancelada con periodo pagado vigente: sigue como activa y se muestran los días que informa el servidor.
  const inGracePeriod = subscriptionStatus === 'canceled' && periodDaysRemaining > 0;
  const displayStatus: SubscriptionStatus = inGracePeriod ? ACTIVE_STATUS : subscriptionStatus ?? status;

  // La pill de la cabecera solo existe para la prueba (en curso o terminada); la tarjeta sale también con cualquier suscripción.
  if (subscriptionStatus && variant !== 'card') return null;

  // Los días se redondean hacia arriba: con 1 día o menos queda el último día.
  const isLastDay = isTrialing && daysRemaining <= 1;
  const endDate = trialEndsAt ? formatDate(trialEndsAt) : '';
  const remaining = isLastDay ? t('trialStatus.lastDay') : t('trialStatus.daysLeft', { days: daysRemaining });

  let title: string;
  let detail: string;
  let compactDetail = '';
  let ctaLabel: string;
  let cardLabel: string;
  let fullText: string;

  if (subscriptionStatus) {
    const statusLabel = t(SUBSCRIPTION_STATUS_KEY[inGracePeriod ? ACTIVE_STATUS : subscriptionStatus]);
    title = statusLabel;
    detail = inGracePeriod
      ? periodDaysRemaining <= 1
        ? t('trialStatus.canceledLastDay')
        : t('trialStatus.canceledRemaining', { days: periodDaysRemaining })
      : t(SUBSCRIPTION_DETAIL_KEY[subscriptionStatus]);
    // Resumen corto que queda visible cuando la tarjeta está minimizada.
    compactDetail = inGracePeriod ? t('trialStatus.daysShort', { days: periodDaysRemaining }) : '';
    ctaLabel = t(SUBSCRIPTION_CTA_KEY[subscriptionStatus]);
    cardLabel = t('trialStatus.subscription');
    fullText = `${cardLabel}: ${statusLabel}${inGracePeriod ? `. ${detail}` : ''}`;
  } else {
    title = isTrialing ? t('trialStatus.label') : t('trialStatus.expiredLabel');
    detail = isTrialing
      ? `${remaining}${endDate ? ` ${t('trialStatus.endsOn', { date: endDate })}` : ''}`
      : t('trialStatus.expiredDesc');
    compactDetail = isTrialing
      ? isLastDay
        ? t('trialStatus.lastDayShort')
        : t('trialStatus.daysShort', { days: daysRemaining })
      : '';
    ctaLabel = t('trialStatus.choosePlan');
    cardLabel = t('trialStatus.label');
    fullText = `${title}. ${detail}`;
  }

  const track = (action: string) => () => analytics.track(PLAN_EVENTS.upgradeClicked, { action });

  if (variant === 'pill') {
    const pillText = !isTrialing
      ? t('trialStatus.pillExpired')
      : isLastDay
        ? t('trialStatus.pillLastDay')
        : t('trialStatus.pill', { days: daysRemaining });
    const content = (
      <>
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span aria-hidden="true">{pillText}</span>
        <span className="sr-only">{fullText}</span>
      </>
    );
    return canManage ? (
      <Link to={PLANS_PATH} onClick={track(BANNER_ACTION.trialPill)} className={PILL_CLASS}>
        {content}
      </Link>
    ) : (
      <span role="status" className={PILL_CLASS}>
        {content}
      </span>
    );
  }

  // Menú colapsado: solo el icono del estado hacia Plan.
  if (collapsed) {
    const icon = <SubscriptionStatusChip status={displayStatus} daysRemaining={daysRemaining} label={fullText} />;
    return (
      <div className="shrink-0 border-t border-[var(--color-border)] p-2">
        {canManage ? (
          <Link to={PLANS_PATH} title={fullText} onClick={track(BANNER_ACTION.trialCard)} className={COLLAPSED_CLASS}>
            {icon}
          </Link>
        ) : (
          <div role="status" title={fullText} className={COLLAPSED_CLASS}>
            {icon}
          </div>
        )}
      </div>
    );
  }

  return (
    <section aria-label={cardLabel} className="shrink-0 border-t border-[var(--color-border)] p-3">
      <div role="status" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
        <h2 className="flex items-center">
          <button
            type="button"
            onClick={() => setCardState(isCardExpanded ? 'minimized' : 'expanded')}
            aria-expanded={isCardExpanded}
            aria-controls={CARD_DETAIL_ID}
            title={isCardExpanded ? t('trialStatus.minimize') : t('trialStatus.expand')}
            className={CARD_TOGGLE_CLASS}
          >
            <SubscriptionStatusChip status={displayStatus} daysRemaining={daysRemaining} label="" size="expanded" />
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-[var(--color-text)]">{title}</span>{' '}
            {!isCardExpanded && compactDetail && (
              <span className="shrink-0 text-xs text-[var(--color-text-muted)]">{compactDetail}</span>
            )}
            {isCardExpanded ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
            )}
          </button>
        </h2>
        <div id={CARD_DETAIL_ID} hidden={!isCardExpanded} className="space-y-2 px-3 pb-3">
          <p className="text-xs text-[var(--color-text-muted)]">{detail}</p>
          {canManage && (
            <Link to={PLANS_PATH} onClick={track(BANNER_ACTION.trialCard)} className={`${CTA_CLASS} w-full`}>
              {ctaLabel}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
};
