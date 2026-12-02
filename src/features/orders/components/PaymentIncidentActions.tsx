import React from 'react';
import { Link } from 'react-router-dom';
import { Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { orderDetailPath } from '../pages/orders.paths';
import { REFUNDABLE_INCIDENT_KINDS, type PaymentIncident } from '../api/payments.constants';

const VIEW_LINK_CLASSES =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--color-border)] text-[var(--color-text-subtle)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

interface PaymentIncidentActionsProps {
  incident: PaymentIncident;
  onRefund: (incident: PaymentIncident) => void;
  onResolve: (incident: PaymentIncident) => void;
}

/**
 * Acciones de una fila o tarjeta: ver el pedido, reembolsar y marcar como resuelto. Todas de solo icono con nombre accesible y 44 px.
 * Reembolsar solo se ofrece donde hay dinero de un cliente por devolver y aún no se pidió; el servidor decide si procede.
 */
export const PaymentIncidentActions: React.FC<PaymentIncidentActionsProps> = ({ incident, onRefund, onResolve }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const canAct = can(user?.role, 'payments:refund');
  const number = incident.orderNumber ?? incident.reference;
  const canRefund = canAct && incident.status === 'open' && REFUNDABLE_INCIDENT_KINDS.includes(incident.kind);
  const canResolve = canAct && incident.status !== 'resolved';

  return (
    <div className="flex items-center justify-end gap-2">
      {incident.orderId && (
        <Link to={orderDetailPath(incident.orderId)} className={VIEW_LINK_CLASSES} aria-label={t('paymentIncidents.actions.viewOrder', { number })} title={t('paymentIncidents.actions.viewOrder', { number })}>
          <Icon name="Eye" size={16} />
        </Link>
      )}
      {canRefund && (
        <IconButton
          variant="outline"
          onClick={() => onRefund(incident)}
          data-write
          aria-label={t('paymentIncidents.actions.refund', { number })}
          title={t('paymentIncidents.actions.refund', { number })}
        >
          <Icon name="Undo2" size={16} />
        </IconButton>
      )}
      {canResolve && (
        <IconButton
          variant="outline"
          onClick={() => onResolve(incident)}
          data-write
          aria-label={t('paymentIncidents.actions.resolve', { number })}
          title={t('paymentIncidents.actions.resolve', { number })}
        >
          <Icon name="CircleCheck" size={16} />
        </IconButton>
      )}
    </div>
  );
};
