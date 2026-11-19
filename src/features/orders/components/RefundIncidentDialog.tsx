import React, { useState } from 'react';
import { Button, Dialog, FormField, Icon, Input, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import type { PaymentIncident } from '../api/payments.constants';
import { useRefundIncident } from '../api/usePaymentIncidents';
import { isAmbiguousFailure, refundErrorKey } from './refundErrors';

interface RefundIncidentDialogProps {
  incident: PaymentIncident | null;
  onClose: () => void;
}

/**
 * Reembolsa la transacción de un incidente (patrón P7). Es dinero que sale de la pasarela y no se puede deshacer: la confirmación
 * pide escribir el número del pedido (o la referencia del cobro si no hay pedido). El servidor es idempotente por incidente, así que
 * reintentar tras un fallo dudoso no devuelve dos veces. Nada cambia en pantalla hasta que el servidor responde.
 */
export const RefundIncidentDialog: React.FC<RefundIncidentDialogProps> = ({ incident, onClose }) => {
  const { t } = useTranslation();
  return (
    <Dialog isOpen={incident !== null} onClose={onClose} title={t('paymentIncidents.refundDialog.title')} description={t('paymentIncidents.refundDialog.description')} maxWidth="md" dismissible={false}>
      {/* Se monta de nuevo por incidente: lo escrito y los errores no pasan de uno a otro. */}
      {incident && <RefundIncidentForm key={incident.id} incident={incident} onClose={onClose} />}
    </Dialog>
  );
};

const RefundIncidentForm: React.FC<{ incident: PaymentIncident; onClose: () => void }> = ({ incident, onClose }) => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const refund = useRefundIncident();
  const expected = incident.orderNumber ?? incident.reference;
  const [typed, setTyped] = useState('');
  const [touched, setTouched] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ambiguous, setAmbiguous] = useState(false);
  const matches = typed.trim().toLowerCase() === expected.toLowerCase();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!matches) return;
    setErrorMessage(null);
    setAmbiguous(false);
    try {
      await refund.mutateAsync({ id: incident.id });
      showSuccess(t('paymentIncidents.refundDialog.success'));
      onClose();
    } catch (error: unknown) {
      if (isAmbiguousFailure(error)) {
        setAmbiguous(true);
        return;
      }
      setErrorMessage(withRequestId(t(refundErrorKey(error)), error, t('errors.requestId')));
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4 text-sm text-[var(--color-text)]">
      <p className="rounded-xl bg-[var(--color-surface-subtle)] p-3 text-xs">{t(`paymentIncidents.kindHelp.${incident.kind}`)}</p>

      {ambiguous && (
        <p role="alert" className="rounded-xl bg-[var(--color-warning-bg)] p-3 text-xs text-[var(--color-warning-text)]">
          {t('paymentIncidents.refundDialog.ambiguous')}
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="rounded-xl bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger-text)]">
          {errorMessage}
        </p>
      )}

      <FormField
        label={t('paymentIncidents.refundDialog.confirmLabel', { value: expected })}
        hint={t('paymentIncidents.refundDialog.confirmHint')}
        error={touched && !matches ? t('paymentIncidents.refundDialog.confirmMismatch', { value: expected }) : undefined}
        required
      >
        <Input value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
      </FormField>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={refund.isPending}>
          <Icon name="X" size={14} />
          <span>{t('paymentIncidents.refundDialog.cancel')}</span>
        </Button>
        <Button type="submit" variant="danger" isLoading={refund.isPending}>
          <Icon name="Undo2" size={14} />
          <span>{t('paymentIncidents.refundDialog.submit')}</span>
        </Button>
      </div>
    </form>
  );
};
