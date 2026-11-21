import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/shared/ui';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { orderDetailPath } from '../pages/orders.paths';
import type { PaymentIncident } from '../api/payments.constants';
import { PaymentIncidentActions } from './PaymentIncidentActions';
import { PaymentIncidentKindBadge, PaymentIncidentStatusBadge } from './PaymentIncidentBadges';
import { PaymentIncidentTransaction } from './PaymentIncidentTransaction';

interface PaymentIncidentCardProps {
  incident: PaymentIncident;
  onRefund: (incident: PaymentIncident) => void;
  onResolve: (incident: PaymentIncident) => void;
}

/** Tarjeta de un incidente (por debajo de `lg`): qué pasó, en qué va, qué hacer y las acciones. */
export const PaymentIncidentCard: React.FC<PaymentIncidentCardProps> = ({ incident, onRefund, onResolve }) => {
  const { t } = useTranslation();

  return (
    <Card className="flex h-full flex-col justify-between space-y-3 p-4">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          {incident.orderId ? (
            <Link
              to={orderDetailPath(incident.orderId)}
              className="-my-2 inline-flex min-h-[44px] items-center rounded font-mono text-xs font-bold text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              {incident.orderNumber ?? incident.reference}
            </Link>
          ) : (
            <span className="text-xs text-[var(--color-text-subtle)]">{t('paymentIncidents.noOrder')}</span>
          )}
          <PaymentIncidentStatusBadge status={incident.status} />
        </div>
        <PaymentIncidentKindBadge kind={incident.kind} />
        <p className="text-xs text-[var(--color-text-muted)]">{t(`paymentIncidents.kindHelp.${incident.kind}`)}</p>
      </div>

      <PaymentIncidentTransaction incident={incident} />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p className="text-xs text-[var(--color-text-muted)]">{formatDateTime(incident.createdAt)}</p>
        <PaymentIncidentActions incident={incident} onRefund={onRefund} onResolve={onResolve} />
      </div>
    </Card>
  );
};
