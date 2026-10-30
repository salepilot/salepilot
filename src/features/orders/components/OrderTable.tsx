import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, IconButton, Icon } from '@/shared/ui';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import type { OrderViewModel } from '../api/mappers';
import { useTranslation } from '@/shared/i18n';
import { orderDetailPath } from '../pages/orders.paths';

interface OrderTableProps {
  orders: OrderViewModel[];
  onSelectOrder?: (order: OrderViewModel) => void;
}

const NUMBER_LINK_CLASSES =
  'font-mono font-bold text-xs text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

export const OrderTable: React.FC<OrderTableProps> = ({ orders, onSelectOrder }) => {
  const { t } = useTranslation();

  return (
    <Table density="compact">
      <TableHeader>
        <TableRow>
          <TableHead>{t('ordersUi.table.number')}</TableHead>
          <TableHead>{t('ordersUi.table.customer')}</TableHead>
          <TableHead>{t('ordersUi.table.orderStatus')}</TableHead>
          <TableHead>{t('ordersUi.table.paymentStatus')}</TableHead>
          <TableHead className="text-right">{t('ordersUi.table.total')}</TableHead>
          <TableHead className="text-right">
            {t('ordersUi.table.actions')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
            <TableCell>
              <Link to={orderDetailPath(order.id)} className={`${NUMBER_LINK_CLASSES} whitespace-nowrap`}>
                {order.orderNumber}
              </Link>
            </TableCell>
            <TableCell className="font-medium text-[var(--color-text)]">{order.customerName}</TableCell>
            <TableCell>
              <OrderStatusBadge status={order.orderStatus} />
            </TableCell>
            <TableCell>
              <PaymentStatusBadge status={order.paymentStatus} />
            </TableCell>
            <TableCell className="font-bold text-[var(--color-text)] whitespace-nowrap" title={order.total.formatted}>
              {order.total.formatted}
            </TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-2">
                <Link
                  to={panelPath.conversations(order.orderNumber)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--color-text-subtle)] hover:text-[var(--color-primary)] rounded-lg hover:bg-[var(--color-surface-subtle)] transition-colors"
                  aria-label={t('ordersUi.table.viewConversation', { number: order.orderNumber })}
                >
                  <Icon name="MessageSquare" size={16} />
                </Link>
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
