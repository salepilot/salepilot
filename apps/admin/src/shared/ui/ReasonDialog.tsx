import { useState, type ReactNode } from 'react';
import { Button, FormField, Icon, type IconName } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { MutationState } from '@/shared/hooks';
import { REASON_MAX_LENGTH, REASON_MIN_LENGTH } from '@/shared/lib';
import { Dialog } from './Dialog';
import { ErrorState } from './ErrorState';

const TEXTAREA_CLASSES =
  'w-full min-h-[7rem] resize-y rounded-xl border bg-[var(--color-surface)] px-3.5 py-2.5 text-base text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50';

export interface ReasonDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  confirmIcon: IconName;
  /** Acción destructiva o crítica: botón de peligro y `dismissible={false}` (no se pierde lo escrito por un clic fuera). */
  critical?: boolean;
  reasonLabel?: string;
  /** Controles propios de la acción (rol, negocio…). Quien los pone decide si son válidos con `extraValid`. */
  children?: ReactNode;
  extraValid?: boolean;
  mutation: MutationState<string>;
  /** Aviso propio de un conflicto (409) con su botón de recarga; sustituye al error genérico. */
  conflict?: ReactNode;
}

type ReasonFormProps = Omit<ReasonDialogProps, 'open' | 'title' | 'description'>;

const ReasonForm = ({ confirmLabel, confirmIcon, critical, reasonLabel, children, extraValid = true, mutation, conflict, onClose }: ReasonFormProps) => {
  const [reason, setReason] = useState('');
  const clean = reason.trim();
  const tooShort = reason !== '' && clean.length < REASON_MIN_LENGTH;
  const tooLong = clean.length > REASON_MAX_LENGTH;
  const error = tooShort ? t('reason.tooShort', { min: REASON_MIN_LENGTH }) : tooLong ? t('reason.tooLong', { max: REASON_MAX_LENGTH }) : undefined;
  const valid = clean.length >= REASON_MIN_LENGTH && !tooLong && extraValid;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) mutation.submit(clean);
      }}
    >
      {children}
      <FormField label={reasonLabel ?? t('reason.label')} hint={t('reason.hint', { min: REASON_MIN_LENGTH, max: REASON_MAX_LENGTH })} error={error} required>
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={4}
          disabled={mutation.isPending}
          className={`${TEXTAREA_CLASSES} ${error ? 'border-[var(--color-danger)] focus-visible:ring-[var(--color-danger)]' : 'border-[var(--color-border)] focus-visible:ring-[var(--color-primary)]'}`}
        />
      </FormField>
      <p className="-mt-2 text-right text-xs text-[var(--color-text-muted)]" aria-hidden="true">
        {t('reason.counter', { count: reason.length, max: REASON_MAX_LENGTH })}
      </p>
      {conflict ?? (mutation.error !== null ? <ErrorState error={mutation.error} title={t('reason.errorTitle')} onRetry={() => valid && mutation.submit(clean)} /> : null)}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant={critical ? 'danger' : 'primary'} disabled={!valid || mutation.isPending} isLoading={mutation.isPending}>
          <Icon name={confirmIcon} size="sm" />
          {mutation.isPending ? t('reason.submitting') : confirmLabel}
        </Button>
      </div>
    </form>
  );
};

/**
 * Diálogo de una acción con motivo obligatorio (10 a 500 caracteres, sin contar espacios de los extremos), contador,
 * botón principal deshabilitado hasta que sea válido, error con reintento y `requestId`. Una acción crítica no se cierra
 * por Escape ni por clic fuera. El formulario se monta al abrir: cada apertura empieza limpia.
 */
export const ReasonDialog = ({ open, onClose, title, description, critical = false, ...form }: ReasonDialogProps) => (
  <Dialog open={open} onClose={onClose} dismissible={!critical} title={title} description={description}>
    {open ? <ReasonForm critical={critical} onClose={onClose} {...form} /> : null}
  </Dialog>
);
