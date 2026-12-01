import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { SubscriptionStatusChip } from '../molecules/SubscriptionStatusChip';
import { Tooltip } from '../molecules/Tooltip';
import type { SubscriptionStatus } from '@/shared/entitlements';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTrial, useCan, PLANS_PATH, PLAN_EVENTS } from '@/shared/entitlements';
import { analytics } from '@/shared/analytics';
import { useTranslation, formatDate } from '@/shared/i18n';
import { usePersistentSelection } from '@/shared/hooks';
import { BANNER_ACTION } from './trialBanner.styles';

interface TrialStatusProps {
  /** Menú lateral comprimido (escritorio). En la hoja «Más» siempre va expandida. */
  collapsed?: boolean;
  /** Id del detalle de la tarjeta. Solo se cambia cuando hay más de una tarjeta en la página (catálogo). */
  detailId?: string;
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

const COLLAPSED_CLASS =
  'relative flex min-h-11 w-full items-center justify-center rounded-lg transition-all duration-300 hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';
const DOT_CLASS = 'absolute right-1 top-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--color-surface)]';
const PILL_BADGE_CLASS = 'shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none';

type StatusDot = 'attention' | 'info' | null;

interface CollapsedStatusProps {
  icon: React.ReactNode;
  fullText: string;
  dot: StatusDot;
  canManage: boolean;
  onClick: () => void;
}

/** Menú colapsado: icono del estado con punto en la esquina y tooltip con el texto completo (mismo patrón que los enlaces). */
const CollapsedStatus: React.FC<CollapsedStatusProps> = ({ icon, fullText, dot, canManage, onClick }) => {
  const content = (
    <span className="relative flex items-center justify-center">
      {icon}
      {dot && (
        <span
          aria-hidden="true"
          className={`${DOT_CLASS} ${dot === 'attention' ? 'bg-amber-600' : 'bg-[var(--color-primary)]'}`}
        />
      )}
    </span>
  );
  return (
    <div className="shrink-0 border-t border-[var(--color-border)] px-3 py-2">
      {canManage ? (
        <Tooltip content={fullText} position="right">
          <Link to={PLANS_PATH} onClick={onClick} className={COLLAPSED_CLASS}>
            {content}
          </Link>
        </Tooltip>
      ) : (
        <Tooltip content={fullText} position="right">
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- el menú está contraído: recibir el foco muestra el texto completo en el tooltip (WCAG 1.4.13) */}
          <div role="status" tabIndex={0} className={COLLAPSED_CLASS}>
            {content}
          </div>
        </Tooltip>
      )}
    </div>
  );
};
const CTA_CLASS =
  'inline-flex items-center justify-center min-h-11 px-3 text-xs font-bold rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-contrast)] transition-colors hover:bg-[var(--color-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';
const CARD_TOGGLE_CLASS =
  'flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left transition-colors hover:bg-[var(--color-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';

/**
 * Estado de la prueba o de la suscripción. Estándar de ubicación: vive en el pie del marco de
 * navegación, nunca en la cabecera ni junto a la marca. En escritorio es la tarjeta del pie del
 * menú lateral; en móvil, la misma tarjeta en el pie de la hoja «Más». Solo refleja el estado que
 * informa el servidor; el botón aparece solo si el rol puede gestionar el plan. La tarjeta se
 * puede minimizar y la preferencia se recuerda en `localStorage`.
 */
export const TrialStatus: React.FC<TrialStatusProps> = ({ collapsed = false, detailId = CARD_DETAIL_ID }) => {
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
      ? `${remaining}${endDate ? ` ${t('trialStatus.endsOn', { date: endDate })}` : ''} ${t('trialStatus.afterTrial')}`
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

  // Menú colapsado: solo el icono del estado hacia Plan.
  if (collapsed) {
    const icon = <SubscriptionStatusChip status={displayStatus} daysRemaining={daysRemaining} label={fullText} size="expanded" />;
    // Punto: ámbar si requiere atención (prueba por terminar o terminada, pago pendiente, cancelada); de marca durante la prueba.
    const needsAttention =
      status === 'trial_expired' ||
      status === 'past_due' ||
      (status === 'canceled' && !inGracePeriod) ||
      (isTrialing && daysRemaining <= 3);
    const dot: StatusDot = needsAttention ? 'attention' : isTrialing ? 'info' : null;
    return (
      <CollapsedStatus icon={icon} fullText={fullText} dot={dot} canManage={canManage} onClick={track(BANNER_ACTION.trialCard)} />
    );
  }

  return (
    <section aria-label={cardLabel} className="shrink-0 border-t border-[var(--color-border)] p-3">
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setCardState(isCardExpanded ? 'minimized' : 'expanded')}
            aria-expanded={isCardExpanded}
            aria-controls={detailId}
            title={isCardExpanded ? t('trialStatus.minimize') : t('trialStatus.expand')}
            className={CARD_TOGGLE_CLASS}
          >
            <SubscriptionStatusChip status={displayStatus} daysRemaining={daysRemaining} label="" size="expanded" />
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-[var(--color-text)]">{title}</span>{' '}
            {!isCardExpanded && compactDetail && (
              <span
                className={`${PILL_BADGE_CLASS} ${
                  isTrialing && daysRemaining > 3
                    ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                    : 'bg-amber-700 text-white'
                }`}
              >
                {compactDetail}
              </span>
            )}
            {isCardExpanded ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
            )}
          </button>
        </div>
        <div id={detailId} hidden={!isCardExpanded} className="space-y-2 px-3 pb-3">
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
