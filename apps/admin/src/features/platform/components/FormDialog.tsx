import type { ReactNode } from 'react';
import { Button, Icon, type IconName } from '@salepilot/ui';
import type { MutationState } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { Dialog, ErrorState } from '@/shared/ui';

export interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  submitLabel: string;
  submitIcon: IconName;
  valid: boolean;
  /** Acción destructiva o crítica: botón de peligro y no se cierra por Escape ni por clic fuera. */
  critical?: boolean;
  mutation: MutationState<void>;
  /** Aviso propio de un conflicto (409) que sustituye al error genérico. */
  conflict?: ReactNode;
  children: ReactNode;
}

/** Diálogo con formulario propio (sin motivo): campos, error con reintento y `requestId`, y botones de 44 px. El contenido se monta al abrir. */
export const FormDialog = ({ open, onClose, title, description, submitLabel, submitIcon, valid, critical = false, mutation, conflict, children }: FormDialogProps) => (
  <Dialog open={open} onClose={onClose} dismissible={!critical} title={title} description={description}>
    {open ? (
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) mutation.submit();
        }}
      >
        {children}
        {conflict ?? (mutation.error !== null ? <ErrorState error={mutation.error} title={t('reason.errorTitle')} onRetry={() => valid && mutation.submit()} /> : null)}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
            <Icon name="X" size="sm" />
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant={critical ? 'danger' : 'primary'} disabled={!valid || mutation.isPending} isLoading={mutation.isPending}>
            <Icon name={submitIcon} size="sm" />
            {mutation.isPending ? t('reason.submitting') : submitLabel}
          </Button>
        </div>
      </form>
    ) : null}
  </Dialog>
);
