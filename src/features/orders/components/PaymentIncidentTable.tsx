import React from 'react';
import { Link } from 'react-router-dom';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, SortableTableHead } from '@/shared/ui';
import { useTableSort } from '@/shared/hooks';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { orderDetailPath } from '../pages/orders.paths';
import type { PaymentIncident } from '../api/payments.constants';
import { PaymentIncidentActions } from './PaymentIncidentActions';
import { PaymentIncidentKindBadge, PaymentIncidentStatusBadge } from './PaymentIncidentBadges';
import { PaymentIncidentTransaction } from './PaymentIncidentTransaction';

const NUMBER_LINK_CLASSES =
  'font-mono font-bold text-xs text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

/** Claves de orden (identificadores, no texto visible). */
const SORT_KEYS = { order: 'order', kind: 'kind', status: 'status', date: 'date' } as const;

interface PaymentIncidentTableProps {
  incidents: PaymentIncident[];
  onRefund: (incident: PaymentIncident) => void;
  onResolve: (incident: PaymentIncident) => void;
}

/** Tabla de incidentes (desde `lg`): la celda principal es un enlace al pedido y las acciones por fila son de solo icono. */
export const PaymentIncidentTable: React.FC<PaymentIncidentTableProps> = ({ incidents, onRefund, onResolve }) => {
  const { t } = useTranslation();
  const { toggleSort, ariaSort, sortRows } = useTableSort();

  // Se ordena lo cargado; el servidor ya entrega lo más reciente primero.
  const rows = sortRows(incidents, {
    [SORT_KEYS.order]: (incident) => incident.orderNumber ?? '',
    [SORT_KEYS.kind]: (incident) => t(`paymentIncidents.kind.${incident.kind}`),
    [SORT_KEYS.status]: (incident) => t(`paymentIncidents.status.${incident.status}`),
    [SORT_KEYS.date]: (incident) => incident.createdAt,
  });

  return (
    <Table density="compact">
      <TableHeader>
        <TableRow>
          <SortableTableHead sort={ariaSort(SORT_KEYS.order)} onToggle={() => toggleSort(SORT_KEYS.order)}>{t('paymentIncidents.table.order')}</SortableTableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.kind)} onToggle={() => toggleSort(SORT_KEYS.kind)}>{t('paymentIncidents.table.kind')}</SortableTableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.status)} onToggle={() => toggleSort(SORT_KEYS.status)}>{t('paymentIncidents.table.status')}</SortableTableHead>
          <TableHead>{t('paymentIncidents.table.reference')}</TableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.date)} onToggle={() => toggleSort(SORT_KEYS.date)}>{t('paymentIncidents.table.date')}</SortableTableHead>
          <TableHead className="text-right">{t('paymentIncidents.table.actions')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((incident) => (
          <TableRow key={incident.id} className="transition-colors hover:bg-[var(--color-surface-hover)]">
            <TableCell>
              {incident.orderId ? (
                <Link to={orderDetailPath(incident.orderId)} className={`${NUMBER_LINK_CLASSES} whitespace-nowrap`}>
                  {incident.orderNumber ?? incident.reference}
                </Link>
              ) : (
                <span className="text-xs text-[var(--color-text-subtle)]">{t('paymentIncidents.noOrder')}</span>
              )}
            </TableCell>
            <TableCell>
              <PaymentIncidentKindBadge kind={incident.kind} />
              <span className="sr-only">{t(`paymentIncidents.kindHelp.${incident.kind}`)}</span>
            </TableCell>
            <TableCell>
              <PaymentIncidentStatusBadge status={incident.status} />
            </TableCell>
            <TableCell>
              <PaymentIncidentTransaction incident={incident} />
            </TableCell>
            <TableCell className="whitespace-nowrap text-xs text-[var(--color-text-muted)]">{formatDateTime(incident.createdAt)}</TableCell>
            <TableCell className="text-right">
              <PaymentIncidentActions incident={incident} onRefund={onRefund} onResolve={onResolve} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
