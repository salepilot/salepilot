import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, Input, RESPONSIVE_GRID } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { Commercial, Plan } from '../api/planSchema';
import { planFormSchema, valuesFromPlan, type PlanFormValues } from '../lib/planForm';
import { previewPricing } from '../lib/planPricing';
import { COMMERCIAL_FIELDS, FEATURES, LIMITS } from '../lib/plans.constants';
import { PlanPricingPreview } from './PlanPricingPreview';

export interface PlanEditorFormProps {
  plan: Plan;
  commercial: Commercial;
  canEdit: boolean;
  onSubmit: (values: PlanFormValues, initial: PlanFormValues) => void;
}

const Section = ({ id, title, hint, children }: { id: string; title: string; hint?: string; children: React.ReactNode }) => (
  <section aria-labelledby={id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
    <h2 id={id} className="text-base font-semibold">
      {title}
    </h2>
    {hint ? <p className="mb-4 mt-1 text-sm text-[var(--color-text-muted)]">{hint}</p> : <div className="mb-4" />}
    {children}
  </section>
);

/**
 * Formulario del plan (RHF + Zod): costo, límites, funciones y, plegados, los parámetros comerciales. La vista previa
 * del precio se calcula con lo que se escribe. Sin `plans:write` todo queda de solo lectura (UX; el servidor decide).
 */
export const PlanEditorForm = ({ plan, commercial, canEdit, onSubmit }: PlanEditorFormProps) => {
  const initial = valuesFromPlan(plan, commercial);
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty },
  } = useForm<PlanFormValues>({ resolver: zodResolver(planFormSchema), mode: 'onChange', defaultValues: initial });
  const watched = useWatch({ control });
  const isFree = plan.id === 'plan_free';

  const cost = Number(watched.costCopMonth ?? 0);
  const rates = {
    launchMultiplier: Number(watched.commercial?.launchMultiplier ?? commercial.launchMultiplier),
    regularMultiplier: Number(watched.commercial?.regularMultiplier ?? commercial.regularMultiplier),
    launchMonths: Number(watched.commercial?.launchMonths ?? commercial.launchMonths),
    annualDiscountPercent: Number(watched.commercial?.annualDiscountPercent ?? commercial.annualDiscountPercent),
  };
  const pricing = previewPricing({ costCopMonth: Number.isFinite(cost) ? cost : 0, ...rates });
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <form onSubmit={handleSubmit((values) => onSubmit(values, initial))} noValidate className="flex flex-col gap-6">
      <fieldset disabled={!canEdit} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
        <legend className="sr-only">{plan.name}</legend>

        <Section id="plan-pricing-title" title={t('plans.editor.pricing.title')}>
          <div className="flex flex-col gap-4">
            <FormField label={t('plans.editor.pricing.cost')} hint={isFree ? t('plans.editor.pricing.costFree') : t('plans.editor.pricing.costHint')} error={errors.costCopMonth?.message}>
              <Input type="number" inputMode="numeric" step="1" disabled={!canEdit || isFree} {...register('costCopMonth', { valueAsNumber: true })} error={Boolean(errors.costCopMonth)} />
            </FormField>
            <PlanPricingPreview pricing={pricing} isFree={isFree} />
          </div>
        </Section>

        <Section id="plan-limits-title" title={t('plans.editor.limits.title')} hint={t('plans.editor.limits.hint')}>
          <div className={RESPONSIVE_GRID.form}>
            {LIMITS.map((limit) => (
              <FormField key={limit.field} label={t(limit.labelKey)} error={errors.limits?.[limit.field]?.message}>
                <Input type="number" inputMode="numeric" step="1" {...register(`limits.${limit.field}`, { valueAsNumber: true })} error={Boolean(errors.limits?.[limit.field])} />
              </FormField>
            ))}
          </div>
        </Section>

        <Section id="plan-features-title" title={t('plans.editor.features.title')} hint={t('plans.editor.features.hint')}>
          <ul className={RESPONSIVE_GRID.form}>
            {FEATURES.map((feature) => (
              <li key={feature.field}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-[var(--color-border)] px-3 text-sm has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                  <input type="checkbox" className="size-5 accent-[var(--color-primary)]" {...register(`features.${feature.field}`)} />
                  <span className="min-w-0 break-words">{t(feature.labelKey)}</span>
                </label>
              </li>
            ))}
          </ul>
        </Section>

        <details className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5" open={Boolean(errors.commercial)}>
          <summary className="min-h-11 cursor-pointer text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]">
            {t('plans.editor.commercialSummary')}
          </summary>
          <p className="mb-4 mt-1 text-sm text-[var(--color-text-muted)]">{t('plans.commercial.subtitle')}</p>
          <div className={RESPONSIVE_GRID.form}>
            {COMMERCIAL_FIELDS.map((field) => (
              <FormField key={field.field} label={t(field.labelKey)} hint={t(field.hintKey)} error={errors.commercial?.[field.field]?.message}>
                <Input type="number" inputMode="decimal" step={field.step} {...register(`commercial.${field.field}`, { valueAsNumber: true })} error={Boolean(errors.commercial?.[field.field])} />
              </FormField>
            ))}
          </div>
        </details>
      </fieldset>

      {canEdit ? (
        <div className="flex flex-col gap-2">
          {hasErrors ? (
            <p role="alert" className="text-sm text-[var(--color-danger-text)]">
              {t('plans.editor.invalidForm')}
            </p>
          ) : null}
          {!isDirty ? <p className="text-sm text-[var(--color-text-muted)]">{t('plans.editor.noChanges')}</p> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={!isDirty} onClick={() => reset(initial)}>
              <Icon name="X" size="sm" />
              {t('plans.editor.discard')}
            </Button>
            <Button type="submit" variant="primary" disabled={!isDirty}>
              <Icon name="Check" size="sm" />
              {t('plans.editor.save')}
            </Button>
          </div>
        </div>
      ) : (
        <p className="flex items-start gap-2 text-sm text-[var(--color-text-muted)]">
          <Icon name="Lock" size="sm" className="mt-0.5 shrink-0" />
          {t('plans.editor.readOnlyNote')}
        </p>
      )}
    </form>
  );
};
