import { formatCurrencyCOP, t } from '@/shared/i18n';
import type { PricingResult } from '../lib/planPricing';

const Row = ({ label, amount }: { label: string; amount: number }) => (
  <div className="min-w-0 overflow-hidden">
    <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
    <dd className="whitespace-nowrap font-semibold [font-size:clamp(1rem,2.5vw,1.25rem)]">{formatCurrencyCOP(amount)}</dd>
  </div>
);

/** Precio que resulta de lo escrito (estimación). Las cifras no se parten: `nowrap` y contenedor con `min-w-0`. */
export const PlanPricingPreview = ({ pricing, isFree }: { pricing: PricingResult; isFree: boolean }) => (
  <section aria-labelledby="pricing-preview-title" className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
    <h3 id="pricing-preview-title" className="mb-3 text-sm font-semibold">
      {t('plans.editor.pricing.title')}
    </h3>
    {isFree ? (
      <p className="text-sm text-[var(--color-text-muted)]">{t('plans.editor.pricing.costFree')}</p>
    ) : (
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Row label={t('plans.editor.pricing.launch')} amount={pricing.launchPriceCopMonth} />
        <Row label={t('plans.editor.pricing.regular')} amount={pricing.regularPriceCopMonth} />
        <Row label={t('plans.editor.pricing.yearFirst')} amount={pricing.priceCopYear} />
        <Row label={t('plans.editor.pricing.yearRegular')} amount={pricing.regularPriceCopYear} />
      </dl>
    )}
    <p className="mt-3 text-xs text-[var(--color-text-muted)]">{t('plans.editor.pricing.previewNote')}</p>
  </section>
);
