import React from 'react';
import { Icon, IconButton, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { PaymentIncident } from '../api/payments.constants';

/**
 * Referencia del cobro y transacción en la pasarela, con copiar para buscarla en el panel de la pasarela. Son identificadores
 * opacos (no secretos ni datos personales); se muestran como texto, nunca como HTML.
 */
export const PaymentIncidentTransaction: React.FC<{ incident: PaymentIncident }> = ({ incident }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(incident.transactionId);
      showSuccess(t('paymentIncidents.actions.copied'));
    } catch {
      showError(t('paymentIncidents.actions.copyError'));
    }
  };

  return (
    <div className="min-w-0 space-y-1 text-xs">
      <p className="break-all font-mono text-[var(--color-text)]">
        <span className="sr-only">{t('paymentIncidents.fields.reference')}: </span>
        {incident.reference}
      </p>
      <div className="flex items-center gap-1">
        <p className="min-w-0 break-all font-mono text-[var(--color-text-muted)]">
          <span className="sr-only">{t('paymentIncidents.fields.transaction')}: </span>
          {incident.transactionId}
        </p>
        <IconButton
          variant="ghost"
          size="sm"
          onClick={() => void copy()}
          aria-label={t('paymentIncidents.actions.copyTransaction')}
          title={t('paymentIncidents.actions.copyTransaction')}
        >
          <Icon name="Copy" size={14} />
        </IconButton>
      </div>
    </div>
  );
};
