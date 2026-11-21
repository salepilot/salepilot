import React, { useState } from 'react';
import { Button, Dialog, Icon, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import type { PaymentIncident } from '../api/payments.constants';
import { useResolveIncident } from '../api/usePaymentIncidents';
import { refundErrorKey } from './refundErrors';

interface ResolveIncidentDialogProps {
  incident: PaymentIncident | null;
  onClose: () => void;
}

/** Marca un incidente como resuelto (patrón P7). No devuelve dinero: la descripción lo dice claro antes de confirmar. */
export const ResolveIncidentDialog: React.FC<ResolveIncidentDialogProps> = ({ incident, onClose }) => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const resolve = useResolveIncident();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const close = () => {
    setErrorMessage(null);
    onClose();
  };

  const confirm = async () => {
    if (!incident) return;
    setErrorMessage(null);
    try {
      await resolve.mutateAsync({ id: incident.id });
      showSuccess(t('paymentIncidents.resolveDialog.success'));
      close();
    } catch (error: unknown) {
      setErrorMessage(withRequestId(t(refundErrorKey(error)), error, t('errors.requestId')));
    }
  };

  return (
    <Dialog
      isOpen={incident !== null}
      onClose={close}
      title={t('paymentIncidents.resolveDialog.title')}
      description={t('paymentIncidents.resolveDialog.description')}
      maxWidth="sm"
      dismissible={false}
    >
      <div className="space-y-4 text-sm text-[var(--color-text)]">
        {errorMessage && (
          <p role="alert" className="rounded-xl bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger-text)]">
            {errorMessage}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="outline" onClick={close} disabled={resolve.isPending}>
            <Icon name="X" size={14} />
            <span>{t('paymentIncidents.resolveDialog.cancel')}</span>
          </Button>
          <Button variant="primary" isLoading={resolve.isPending} onClick={() => void confirm()}>
            <Icon name="CircleCheck" size={14} />
            <span>{t('paymentIncidents.resolveDialog.submit')}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
