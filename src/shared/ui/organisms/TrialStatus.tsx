import React from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon';
import { SubscriptionStatusChip } from '../molecules/SubscriptionStatusChip';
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

const PILL_CLASS =
  'inline-flex items-center gap-1.5 min-h-11 px-3 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-bold text-[var(--color-text)] whitespace-nowrap lg:hidden';
const COLLAPSED_CLASS =
  'flex min-h-[30px] items-center justify-center rounded-lg hover:bg-[var(--color-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';
const CTA_CLASS =
  'inline-flex items-center justify-center min-h-11 px-3 text-xs font-bold rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-contrast)]';

/**
 * Estado de la prueba gratuita (patrón de Shopify): tarjeta en el pie del menú lateral en
 * escritorio y pill en el encabezado en móvil. Solo refleja el estado que informa el servidor;
 * el botón aparece solo si el rol puede gestionar el plan.
 */
export const TrialStatus: React.FC<TrialStatusProps> = ({ variant, collapsed = false }) => {
  const { t } = useTranslation();
  const { status, daysRemaining, periodDaysRemaining, trialEndsAt } = useTrial();
  const canManage = useCan('billing:manage').allowed;

  const isTrialing = status === 'trialing';
  if (!status) return null;

  // Menú colapsado fuera de la prueba: solo un icono de suscripción hacia Plan, con el estado.
  if (!isTrialing && status !== 'trial_expired') {
    if (variant !== 'card') return null;
    // Cancelada con periodo pagado vigente: sigue como activa y se muestran los días que informa el servidor.
    const inGracePeriod = status === 'canceled' && periodDaysRemaining > 0;
    const displayStatus = inGracePeriod ? ACTIVE_STATUS : status;
    const statusLabel = t(SUBSCRIPTION_STATUS_KEY[displayStatus]);
    const statusDetail =
      inGracePeriod
        ? periodDaysRemaining <= 1
          ? t('trialStatus.canceledLastDay')
          : t('trialStatus.canceledRemaining', { days: periodDaysRemaining })
        : t(SUBSCRIPTION_DETAIL_KEY[status]);
    if (!collapsed) {
      return (
        <section aria-label={t('trialStatus.subscription')} className="shrink-0 border-t border-[var(--color-border)] p-3">
          <div role="status" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--color-text)]">
              <SubscriptionStatusChip status={displayStatus} label="" size="expanded" />
              <span>{statusLabel}</span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">{statusDetail}</p>
            {canManage && (
              <Link
                to={PLANS_PATH}
                onClick={() => analytics.track(PLAN_EVENTS.upgradeClicked, { action: BANNER_ACTION.trialCard })}
                className={`${CTA_CLASS} w-full`}
              >
                {t(SUBSCRIPTION_CTA_KEY[status])}
              </Link>
            )}
          </div>
        </section>
      );
    }
    const subscriptionText = `${t('trialStatus.subscription')}: ${statusLabel}${inGracePeriod ? `. ${statusDetail}` : ''}`;
    const icon = <SubscriptionStatusChip status={displayStatus} label={subscriptionText} />;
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
        <Icon name="Clock" size="xs" className="shrink-0" aria-hidden="true" />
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
      <SubscriptionStatusChip status={status} daysRemaining={daysRemaining} label={fullText} />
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
          <SubscriptionStatusChip status={status} daysRemaining={daysRemaining} label="" size="expanded" />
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
