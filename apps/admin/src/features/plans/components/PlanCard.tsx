import { Link } from 'react-router-dom';
import { Icon } from '@salepilot/ui';
import { planPath } from '@/app/router/routes.constants';
import { formatCurrencyCOP, formatNumber, t } from '@/shared/i18n';
import type { Commercial, Plan } from '../api/planSchema';
import { FEATURES, LIMITS, SUMMARY_LIMITS } from '../lib/plans.constants';

export interface PlanCardProps {
  plan: Plan;
  commercial: Commercial;
  canEdit: boolean;
}

/** Resumen de un plan: precio de lanzamiento y regular, límites principales y cuántas funciones tiene activas. */
export const PlanCard = ({ plan, commercial, canEdit }: PlanCardProps) => {
  const isFree = plan.regularPriceCopMonth === 0;
  const featuresOn = FEATURES.filter((feature) => plan.features[feature.key]).length;
  const headingId = `plan-${plan.id}-title`;
  return (
    <article aria-labelledby={headingId} className="flex min-w-0 flex-col gap-4 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <header className="flex flex-col gap-1">
        <h2 id={headingId} className="text-lg font-semibold">
          {plan.name}
        </h2>
        {plan.id === 'plan_free' ? <p className="text-sm text-[var(--color-text-muted)]">{t('plans.card.trial', { days: commercial.trialDays })}</p> : null}
      </header>

      <dl className="flex flex-col gap-2">
        {isFree ? (
          <div>
            <dt className="sr-only">{t('plans.editor.pricing.launch')}</dt>
            <dd className="text-2xl font-semibold">{t('plans.card.free')}</dd>
          </div>
        ) : (
          <>
            <div className="min-w-0">
              <dt className="text-xs text-[var(--color-text-muted)]">{t('plans.card.monthLaunch', { months: commercial.launchMonths })}</dt>
              <dd className="whitespace-nowrap text-2xl font-semibold">{t('plans.card.perMonth', { price: formatCurrencyCOP(plan.launchPriceCopMonth) })}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-[var(--color-text-muted)]">{t('plans.card.monthRegular', { next: commercial.launchMonths + 1 })}</dt>
              <dd className="whitespace-nowrap text-base font-medium">{t('plans.card.perMonth', { price: formatCurrencyCOP(plan.regularPriceCopMonth) })}</dd>
            </div>
          </>
        )}
      </dl>

      <section aria-label={t('plans.card.limits')} className="flex flex-col gap-1.5 border-t border-[var(--color-border)] pt-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{t('plans.card.limits')}</h3>
        <dl className="flex flex-col gap-1 text-sm">
          {LIMITS.filter((limit) => SUMMARY_LIMITS.includes(limit.key)).map((limit) => (
            <div key={limit.key} className="flex items-baseline justify-between gap-3">
              <dt className="min-w-0 text-[var(--color-text-muted)]">{t(limit.labelKey)}</dt>
              <dd className="whitespace-nowrap font-medium">{formatNumber(plan.limits[limit.key])}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t('plans.card.features', { on: featuresOn, total: FEATURES.length })}</p>
      </section>

      <Link
        to={planPath(plan.id)}
        aria-label={t(canEdit ? 'plans.card.editLabel' : 'plans.card.viewLabel', { name: plan.name })}
        className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] px-4 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      >
        <Icon name={canEdit ? 'Pencil' : 'Eye'} size="sm" />
        {canEdit ? t('plans.card.edit') : t('plans.card.view')}
      </Link>
    </article>
  );
};
