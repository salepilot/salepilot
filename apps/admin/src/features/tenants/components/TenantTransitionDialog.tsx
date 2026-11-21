import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, FormField, Icon } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { Dialog, ErrorState } from '@/shared/ui';
import type { Tenant } from '../api/tenantSchema';
import type { TransitionState } from '../hooks/useTenantTransition';
import { REASON_MAX_LENGTH, REASON_MIN_LENGTH } from '../lib/tenants.constants';

const TEXTAREA_CLASSES =
  'w-full min-h-[7rem] resize-y rounded-xl border bg-[var(--color-surface)] px-3.5 py-2.5 text-base text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50';

/** Motivo de 10 a 500 caracteres (sin contar espacios de los extremos), con mensajes claros en español. */
const reasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(REASON_MIN_LENGTH, t('tenants.detail.dialog.reasonTooShort', { min: REASON_MIN_LENGTH }))
    .max(REASON_MAX_LENGTH, t('tenants.detail.dialog.reasonTooLong', { max: REASON_MAX_LENGTH })),
});
type ReasonValues = z.infer<typeof reasonSchema>;

interface TransitionFormProps {
  tenant: Tenant;
  state: TransitionState;
  onReload: () => void;
}

const TransitionForm = ({ tenant, state, onReload }: TransitionFormProps) => {
  const isSuspend = state.transition === 'suspend';
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<ReasonValues>({ resolver: zodResolver(reasonSchema), mode: 'onChange', defaultValues: { reason: '' } });
  const length = useWatch({ control, name: 'reason' }).length;
  const onSubmit = handleSubmit((values) => state.submit(values.reason));
  const error = errors.reason?.message;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {isSuspend ? (
        <section aria-labelledby="consequences-title" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
          <h3 id="consequences-title" className="mb-2 text-sm font-semibold">
            {t('tenants.detail.dialog.consequencesTitle')}
          </h3>
          <ul className="flex flex-col gap-1.5 text-sm text-[var(--color-text-muted)]">
            <li className="flex gap-2">
              <Icon name="LogOut" size="sm" className="mt-0.5 shrink-0" />
              <span>{t('tenants.detail.dialog.consequenceSessions')}</span>
            </li>
            <li className="flex gap-2">
              <Icon name="Store" size="sm" className="mt-0.5 shrink-0" />
              <span>{t('tenants.detail.dialog.consequenceStore')}</span>
            </li>
            {tenant.openOrdersCount > 0 ? (
              <li className="flex gap-2 font-medium text-[var(--color-warning-text)]">
                <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
                <span>{t('tenants.detail.dialog.consequenceOrders', { count: tenant.openOrdersCount })}</span>
              </li>
            ) : null}
            <li className="flex gap-2">
              <Icon name="ShieldCheck" size="sm" className="mt-0.5 shrink-0" />
              <span>{t('tenants.detail.dialog.consequenceKept')}</span>
            </li>
          </ul>
        </section>
      ) : null}

      <FormField
        label={isSuspend ? t('tenants.detail.dialog.reasonLabel') : t('tenants.detail.dialog.activateReasonLabel')}
        hint={t('tenants.detail.dialog.reasonHint', { min: REASON_MIN_LENGTH, max: REASON_MAX_LENGTH })}
        error={error}
        required
      >
        <textarea
          {...register('reason')}
          rows={4}
          disabled={state.isPending}
          className={`${TEXTAREA_CLASSES} ${error ? 'border-[var(--color-danger)] focus-visible:ring-[var(--color-danger)]' : 'border-[var(--color-border)] focus-visible:ring-[var(--color-primary)]'}`}
        />
      </FormField>
      <p className="-mt-2 text-right text-xs text-[var(--color-text-muted)]" aria-hidden="true">
        {t('tenants.detail.dialog.reasonCounter', { count: length, max: REASON_MAX_LENGTH })}
      </p>

      {state.isConflict ? (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <p className="font-semibold">{t('tenants.detail.conflict.title')}</p>
          <p>{t('tenants.detail.conflict.body')}</p>
          <Button type="button" variant="outline" size="sm" onClick={onReload} className="self-start">
            <Icon name="RefreshCw" size="sm" />
            {t('tenants.detail.conflict.reload')}
          </Button>
        </div>
      ) : state.error !== null ? (
        <ErrorState error={state.error} title={t('tenants.detail.dialog.errorTitle')} onRetry={() => void onSubmit()} />
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant={isSuspend ? 'danger' : 'primary'} disabled={!isValid || state.isPending || state.isConflict} isLoading={state.isPending}>
          <Icon name={isSuspend ? 'Pause' : 'Play'} size="sm" />
          {state.isPending ? t('tenants.detail.dialog.submitting') : isSuspend ? t('tenants.detail.dialog.suspendConfirm') : t('tenants.detail.dialog.activateConfirm')}
        </Button>
      </div>
    </form>
  );
};

export interface TenantTransitionDialogProps {
  tenant: Tenant;
  state: TransitionState;
  onReload: () => void;
}

/**
 * Diálogo de suspender o reactivar un negocio. Suspender es destructivo: icono + texto + confirmación, con
 * `dismissible={false}` (ni Escape ni clic fuera lo cierran, para no perder el motivo escrito), nombre del negocio,
 * consecuencias, motivo obligatorio con contador y botón principal deshabilitado hasta que el motivo es válido.
 * Reactivar usa el mismo diálogo, más ligero (sin consecuencias, y se puede descartar).
 */
export const TenantTransitionDialog = ({ tenant, state, onReload }: TenantTransitionDialogProps) => {
  const isSuspend = state.transition === 'suspend';
  return (
    <Dialog
      open={state.transition !== null}
      onClose={state.close}
      dismissible={!isSuspend}
      title={isSuspend ? t('tenants.detail.dialog.suspendTitle') : t('tenants.detail.dialog.activateTitle')}
      description={
        isSuspend
          ? t('tenants.detail.dialog.suspendDescription', { name: tenant.name })
          : t('tenants.detail.dialog.activateDescription', { name: tenant.name })
      }
    >
      {state.transition !== null ? <TransitionForm key={state.transition} tenant={tenant} state={state} onReload={onReload} /> : null}
    </Dialog>
  );
};
