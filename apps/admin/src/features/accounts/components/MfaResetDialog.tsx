import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, FormField, Icon, Textarea, type IconName } from '@salepilot/ui';
import { t, type TranslationKey } from '@/shared/i18n';
import { Dialog, ErrorState } from '@/shared/ui';
import type { MfaResetState } from '../hooks/useAccountMfaReset';
import { MFA_ENROLL_WINDOW_HOURS, REASON_MAX_LENGTH, REASON_MIN_LENGTH } from '../lib/accounts.constants';

/** Motivo de 10 a 500 caracteres (sin contar espacios de los extremos), con mensajes claros en español. */
const reasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(REASON_MIN_LENGTH, t('accounts.reset.reasonTooShort', { min: REASON_MIN_LENGTH }))
    .max(REASON_MAX_LENGTH, t('accounts.reset.reasonTooLong', { max: REASON_MAX_LENGTH })),
});
type ReasonValues = z.infer<typeof reasonSchema>;

const CONSEQUENCES: readonly { icon: IconName; key: TranslationKey }[] = [
  { icon: 'KeyRound', key: 'accounts.reset.consequenceApp' },
  { icon: 'LogOut', key: 'accounts.reset.consequenceSessions' },
  { icon: 'Clock', key: 'accounts.reset.consequenceWindow' },
];

const ResetForm = ({ state }: { state: MfaResetState }) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<ReasonValues>({ resolver: zodResolver(reasonSchema), mode: 'onChange', defaultValues: { reason: '' } });
  const length = useWatch({ control, name: 'reason' }).length;
  const onSubmit = handleSubmit((values) => state.submit(values.reason));
  const error = errors.reason?.message;
  const blockingMessage = state.isLastSuperAdmin
    ? t('accounts.reset.lastSuperAdmin')
    : state.isNotFound
      ? t('accounts.reset.notFound')
      : state.isForbidden
        ? t('accounts.reset.forbidden')
        : null;
  const blocked = blockingMessage !== null;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <section aria-labelledby="mfa-reset-consequences" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
        <h3 id="mfa-reset-consequences" className="mb-2 text-sm font-semibold">
          {t('accounts.reset.consequencesTitle')}
        </h3>
        <ul className="flex flex-col gap-1.5 text-sm text-[var(--color-text-muted)]">
          {CONSEQUENCES.map((item) => (
            <li key={item.key} className="flex gap-2">
              <Icon name={item.icon} size="sm" className="mt-0.5 shrink-0" />
              <span>{t(item.key, { hours: MFA_ENROLL_WINDOW_HOURS })}</span>
            </li>
          ))}
        </ul>
      </section>

      <FormField
        label={t('accounts.reset.reasonLabel')}
        hint={t('accounts.reset.reasonHint', { min: REASON_MIN_LENGTH, max: REASON_MAX_LENGTH })}
        error={error}
        required
      >
        <Textarea {...register('reason')} rows={4} disabled={state.isPending || blocked} error={Boolean(error)} className="min-h-[7rem]" />
      </FormField>
      <p className="-mt-2 text-right text-xs text-[var(--color-text-muted)]" aria-hidden="true">
        {t('accounts.reset.reasonCounter', { count: length, max: REASON_MAX_LENGTH })}
      </p>

      {blockingMessage ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
          <span>{blockingMessage}</span>
        </p>
      ) : state.error !== null ? (
        <ErrorState error={state.error} title={t('accounts.reset.errorTitle')} onRetry={() => void onSubmit()} />
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {blocked ? t('common.close') : t('common.cancel')}
        </Button>
        <Button type="submit" variant="danger" disabled={!isValid || state.isPending || blocked} isLoading={state.isPending}>
          <Icon name="KeyRound" size="sm" />
          {state.isPending ? t('accounts.reset.submitting') : t('accounts.reset.confirm')}
        </Button>
      </div>
    </form>
  );
};

/**
 * Restablecer el segundo factor de otra cuenta: destructivo (icono + texto + confirmación), `dismissible={false}` para no
 * perder el motivo, nombre y correo de la cuenta, consecuencias y motivo obligatorio con contador. Los rechazos definitivos
 * del servidor (409 último SUPER_ADMIN, 404, 403) bloquean el envío y lo explican; red y 5xx ofrecen reintentar.
 */
export const MfaResetDialog = ({ state }: { state: MfaResetState }) => (
  <Dialog
    open={state.target !== null}
    onClose={state.close}
    dismissible={false}
    title={t('accounts.reset.title')}
    description={
      state.target
        ? t('accounts.reset.description', { name: state.target.fullName.trim() || t('common.unnamedAccount'), email: state.target.email })
        : undefined
    }
  >
    {state.target !== null ? <ResetForm key={state.target.id} state={state} /> : null}
  </Dialog>
);
