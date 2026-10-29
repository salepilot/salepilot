import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, CreditCard, AlertTriangle } from 'lucide-react';
import type { SubscriptionStatus } from '@/shared/entitlements';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTrial, useCan, PLANS_PATH, PLAN_EVENTS } from '@/shared/entitlements';
import { analytics } from '@/shared/analytics';
import { useTranslation, formatDate } from '@/shared/i18n';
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

const PILL_CLASS =
  'inline-flex items-center gap-1.5 min-h-11 px-3 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-bold text-[var(--color-text)] whitespace-nowrap lg:hidden';
const COLLAPSED_CLASS =
  'flex flex-col items-center justify-center gap-0.5 min-h-11 rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]';
const CTA_CLASS =
  'inline-flex items-center justify-center min-h-11 px-3 text-xs font-bold rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-contrast)]';

/**
 * Estado de la prueba gratuita (patrón de Shopify): tarjeta en el pie del menú lateral en
 * escritorio y pill en el encabezado en móvil. Solo refleja el estado que informa el servidor;
 * el botón aparece solo si el rol puede gestionar el plan.
 */
export const TrialStatus: React.FC<TrialStatusProps> = ({ variant, collapsed = false }) => {
  const { t } = useTranslation();
  const { status, daysRemaining, trialEndsAt } = useTrial();
  const canManage = useCan('manage_billing').allowed;

  const isTrialing = status === 'trialing';
  if (!status) return null;

  // Menú colapsado fuera de la prueba: solo un icono de suscripción hacia Plan, con el estado.
  if (!isTrialing && status !== 'trial_expired') {
    if (variant !== 'card' || !collapsed) return null;
    const subscriptionText = `${t('trialStatus.subscription')}: ${t(SUBSCRIPTION_STATUS_KEY[status])}`;
    const SubscriptionIcon = status === 'past_due' ? AlertTriangle : CreditCard;
    const icon = (
      <>
        <SubscriptionIcon className="w-4 h-4" aria-hidden="true" />
        <span className="sr-only">{subscriptionText}</span>
      </>
    );
    return (
      <div className="shrink-0 border-t border-[var(--color-border)] p-2">
        {canManage ? (
          <Link to={PLANS_PATH} title={subscriptionText} className={COLLAPSED_CLASS}>
            {icon}
          </Link>
        ) : (
          <div role="status" title={subscriptionText} className={COLLAPSED_CLASS}>
            {icon}
          </div>
        )}
      </div>
    );
  }

  // Los días se redondean hacia arriba: con 1 día o menos queda el último día.
  const isLastDay = isTrialing && daysRemaining <= 1;
  const title = isTrialing ? t('trialStatus.label') : t('trialStatus.expiredLabel');
  const remaining = isLastDay ? t('trialStatus.lastDay') : t('trialStatus.daysLeft', { days: daysRemaining });
  const endDate = trialEndsAt ? formatDate(trialEndsAt) : '';
  const detail = isTrialing ? remaining : t('trialStatus.expiredDesc');
  const fullText = `${title}. ${detail}${isTrialing && endDate ? ` ${t('trialStatus.endsOn', { date: endDate })}` : ''}`;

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

  if (collapsed) {
    const collapsedContent = (
      <>
        <Clock className="w-4 h-4" aria-hidden="true" />
        {isTrialing && !isLastDay && (
          <span aria-hidden="true" className="text-[10px] font-bold leading-none">
            {daysRemaining}
          </span>
        )}
        <span className="sr-only">{fullText}</span>
      </>
    );
    return (
      <div className="shrink-0 border-t border-[var(--color-border)] p-2">
        {canManage ? (
          <Link to={PLANS_PATH} title={fullText} onClick={track(BANNER_ACTION.trialCard)} className={COLLAPSED_CLASS}>
            {collapsedContent}
          </Link>
        ) : (
          <div role="status" title={fullText} className={COLLAPSED_CLASS}>
            {collapsedContent}
          </div>
        )}
      </div>
    );
  }

  return (
    <section aria-label={t('trialStatus.label')} className="shrink-0 border-t border-[var(--color-border)] p-3">
      <div role="status" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--color-text)]">
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{title}</span>
        </div>
        <p className="text-xs text-[var(--color-text-muted)]">
          {detail}
          {isTrialing && endDate ? ` ${t('trialStatus.endsOn', { date: endDate })}` : ''}
        </p>
        {canManage && (
          <Link to={PLANS_PATH} onClick={track(BANNER_ACTION.trialCard)} className={`${CTA_CLASS} w-full`}>
            {t('trialStatus.choosePlan')}
          </Link>
        )}
      </div>
    </section>
  );
};
