import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Button, Icon } from '@/shared/ui';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import type { OrderViewModel } from '../api/mappers';
import { ChevronRight, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';

interface OrderTableProps {
  orders: OrderViewModel[];
  onSelectOrder?: (order: OrderViewModel) => void;
}

export const OrderTable: React.FC<OrderTableProps> = ({ orders, onSelectOrder }) => {
  const { t } = useTranslation();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('ordersUi.table.number')}</TableHead>
          <TableHead>{t('ordersUi.table.customer')}</TableHead>
          <TableHead>{t('ordersUi.table.orderStatus')}</TableHead>
          <TableHead>{t('ordersUi.table.paymentStatus')}</TableHead>
          <TableHead>{t('ordersUi.table.total')}</TableHead>
          <TableHead className="text-right">
            {t('ordersUi.table.actions')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
            <TableCell className="font-mono font-bold text-xs text-[var(--color-text)]">{order.orderNumber}</TableCell>
            <TableCell className="font-medium text-[var(--color-text)]">{order.customerName}</TableCell>
            <TableCell>
              <OrderStatusBadge status={order.orderStatus} />
            </TableCell>
            <TableCell>
              <PaymentStatusBadge status={order.paymentStatus} />
            </TableCell>
            <TableCell className="font-bold text-[var(--color-text)]">{order.total.formatted}</TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-2">
                <Link
                  to={panelPath.conversations(order.orderNumber)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--color-text-subtle)] hover:text-[var(--color-primary)] rounded-lg hover:bg-[var(--color-surface-subtle)] transition-colors"
                  aria-label={t('ordersUi.table.viewConversation', { number: order.orderNumber })}
                >
                  <Icon icon={MessageSquare} size="sm" aria-hidden="true" />
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onSelectOrder?.(order)}
                  className="flex items-center gap-1 text-xs"
                  aria-label={t('ordersUi.table.viewDetailOf', { number: order.orderNumber })}
                >
                  <span>{t('ordersUi.table.viewDetail')}</span>
                  <Icon icon={ChevronRight} size="xs" aria-hidden="true" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
