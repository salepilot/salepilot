import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, FormField, Icon, Textarea } from '@salepilot/ui';
import { formatCurrencyCOP, t } from '@/shared/i18n';
import { Dialog, ErrorState } from '@/shared/ui';
import type { PlanSaveState } from '../hooks/usePlanSave';
import type { PlanDiffLine } from '../lib/planForm';
import type { PricingResult } from '../lib/planPricing';
import { REASON_MAX_LENGTH, REASON_MIN_LENGTH } from '../lib/plans.constants';

const reasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(REASON_MIN_LENGTH, t('plans.confirm.reasonTooShort', { min: REASON_MIN_LENGTH }))
    .max(REASON_MAX_LENGTH, t('plans.confirm.reasonTooLong', { max: REASON_MAX_LENGTH })),
});
type ReasonValues = z.infer<typeof reasonSchema>;

interface ConfirmFormProps {
  state: PlanSaveState;
  diff: readonly PlanDiffLine[];
  pricing: PricingResult | null;
  version: number;
  onReload: () => void;
}

const ConfirmForm = ({ state, diff, pricing, version, onReload }: ConfirmFormProps) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<ReasonValues>({ resolver: zodResolver(reasonSchema), mode: 'onChange', defaultValues: { reason: '' } });
  const length = useWatch({ control, name: 'reason' }).length;
  const onSubmit = handleSubmit((values) => state.submit(values.reason, version));
  const error = errors.reason?.message;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <section aria-labelledby="plan-changes-title" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
        <h3 id="plan-changes-title" className="mb-2 text-sm font-semibold">
          {t('plans.confirm.changesTitle')}
        </h3>
        <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto text-sm text-[var(--color-text-muted)]">
          {diff.map((line) => (
            <li key={line.id} className="break-words">
              {t('plans.confirm.change', { label: line.label, from: line.from, to: line.to })}
            </li>
          ))}
        </ul>
        {pricing !== null && pricing.regularPriceCopMonth > 0 ? (
          <div className="mt-3 border-t border-[var(--color-border)] pt-2 text-sm">
            <p className="font-medium">{t('plans.confirm.priceTitle')}</p>
            <p>{t('plans.confirm.priceLine', { label: t('plans.editor.pricing.launch'), price: formatCurrencyCOP(pricing.launchPriceCopMonth) })}</p>
            <p>{t('plans.confirm.priceLine', { label: t('plans.editor.pricing.regular'), price: formatCurrencyCOP(pricing.regularPriceCopMonth) })}</p>
          </div>
        ) : null}
      </section>

      <FormField label={t('plans.confirm.reasonLabel')} hint={t('plans.confirm.reasonHint', { min: REASON_MIN_LENGTH, max: REASON_MAX_LENGTH })} error={error} required>
        <Textarea {...register('reason')} rows={4} disabled={state.isPending} error={Boolean(error)} className="min-h-[7rem]" />
      </FormField>
      <p className="-mt-2 text-right text-xs text-[var(--color-text-muted)]" aria-hidden="true">
        {t('plans.confirm.reasonCounter', { count: length, max: REASON_MAX_LENGTH })}
      </p>

      {state.isConflict ? (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <p className="font-semibold">{t('plans.confirm.conflictTitle')}</p>
          <p>{t('plans.confirm.conflictBody')}</p>
          <Button type="button" variant="outline" size="sm" onClick={onReload} className="self-start">
            <Icon name="RefreshCw" size="sm" />
            {t('plans.confirm.conflictReload')}
          </Button>
        </div>
      ) : state.error !== null ? (
        <ErrorState error={state.error} title={state.isInvalid ? t('plans.confirm.invalidTitle') : t('plans.confirm.errorTitle')} onRetry={() => void onSubmit()} />
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" disabled={!isValid || state.isPending || state.isConflict} isLoading={state.isPending}>
          <Icon name="Check" size="sm" />
          {state.isPending ? t('plans.confirm.submitting') : t('plans.confirm.submit')}
        </Button>
      </div>
    </form>
  );
};

export interface PlanConfirmDialogProps extends ConfirmFormProps {
  planName: string;
}

/**
 * Confirmación del cambio de un plan: qué cambia, el precio que resulta y el motivo obligatorio (10 a 500). Afecta a
 * todos los negocios, así que no se cierra por Escape ni por clic fuera (no se pierde el motivo escrito).
 */
export const PlanConfirmDialog = ({ planName, state, ...rest }: PlanConfirmDialogProps) => (
  <Dialog open={state.pending !== null} onClose={state.close} dismissible={false} title={t('plans.confirm.title', { name: planName })} description={t('plans.confirm.description')}>
    {state.pending !== null ? <ConfirmForm state={state} {...rest} /> : null}
  </Dialog>
);
