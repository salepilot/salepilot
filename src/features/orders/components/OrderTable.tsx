import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, SortableTableHead, IconButton, Icon, MoneyText } from '@/shared/ui';
import { useTableSort } from '@/shared/hooks';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import type { OrderViewModel } from '../api/mappers';
import { useTranslation } from '@/shared/i18n';
import { ORDER_STATUS_LABEL } from '../api/orderLabels.constants';
import { orderDetailPath } from '../pages/orders.paths';

interface OrderTableProps {
  orders: OrderViewModel[];
  onSelectOrder?: (order: OrderViewModel) => void;
}

const NUMBER_LINK_CLASSES =
  'font-mono font-bold text-xs text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

/** Claves de orden (identificadores, no texto visible). */
const SORT_KEYS = {
  number: 'orderNumber',
  customer: 'customerName',
  status: 'status',
  total: 'total',
} as const;

export const OrderTable: React.FC<OrderTableProps> = ({ orders, onSelectOrder }) => {
  const { t } = useTranslation();
  const { toggleSort, ariaSort, sortRows } = useTableSort();

  // Se ordena lo cargado; el orden del servidor llegará cuando el contrato exponga `sort`.
  const sortedOrders = sortRows(orders, {
    [SORT_KEYS.number]: (order) => order.orderNumber,
    [SORT_KEYS.customer]: (order) => order.customerName,
    [SORT_KEYS.status]: (order) => t(ORDER_STATUS_LABEL[order.orderStatus]),
    [SORT_KEYS.total]: (order) => order.total.amount,
  });

  return (
    <Table density="compact">
      <TableHeader>
        <TableRow>
          <SortableTableHead sort={ariaSort(SORT_KEYS.number)} onToggle={() => toggleSort(SORT_KEYS.number)}>
            {t('ordersUi.table.number')}
          </SortableTableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.customer)} onToggle={() => toggleSort(SORT_KEYS.customer)}>
            {t('ordersUi.table.customer')}
          </SortableTableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.status)} onToggle={() => toggleSort(SORT_KEYS.status)}>
            {t('ordersUi.table.status')}
          </SortableTableHead>
          <SortableTableHead align="right" sort={ariaSort(SORT_KEYS.total)} onToggle={() => toggleSort(SORT_KEYS.total)}>
            {t('ordersUi.table.total')}
          </SortableTableHead>
          <TableHead className="text-right">
            {t('ordersUi.table.actions')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sortedOrders.map((order) => (
          <TableRow key={order.id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
            <TableCell>
              <Link to={orderDetailPath(order.id)} className={`${NUMBER_LINK_CLASSES} whitespace-nowrap`}>
                {order.orderNumber}
              </Link>
            </TableCell>
            <TableCell className="font-medium text-[var(--color-text)]">{order.customerName}</TableCell>
            <TableCell>
              <div className="flex flex-col items-start gap-1">
                <OrderStatusBadge status={order.orderStatus} />
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
            </TableCell>
            <TableCell className="text-right font-bold text-[var(--color-text)]">
              <MoneyText amount={order.total.amount} size="sm" className="font-bold" />
            </TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-2">
                {order.conversationId && (
                  <Link
                    to={panelPath.conversation(order.conversationId)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--color-text-subtle)] hover:text-[var(--color-primary)] rounded-lg hover:bg-[var(--color-surface-subtle)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                    aria-label={t('ordersUi.table.viewConversation', { number: order.orderNumber })}
                  >
                    <Icon name="MessageSquare" size={16} />
                  </Link>
                )}
                <IconButton
                  variant="outline"
                  onClick={() => onSelectOrder?.(order)}
                  aria-label={t('ordersUi.table.viewDetailOf', { number: order.orderNumber })}
                  title={t('ordersUi.table.viewDetailOf', { number: order.orderNumber })}
                >
                  <Icon name="Eye" size={16} />
                </IconButton>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
