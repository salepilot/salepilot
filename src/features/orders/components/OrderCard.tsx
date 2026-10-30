import React from 'react';
import { Card, Button, Icon } from '@/shared/ui';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import type { OrderViewModel } from '../api/mappers';
import { useTranslation } from '@/shared/i18n';

interface OrderCardProps {
  order: OrderViewModel;
  onSelect?: (order: OrderViewModel) => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, onSelect }) => {
  const { t } = useTranslation();

  return (
    <Card className="p-4 flex flex-col justify-between space-y-3 h-full">
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0">
          <span className="text-xs font-mono font-bold text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] px-2 py-0.5 rounded-md whitespace-nowrap">
            {order.orderNumber}
          </span>
          <h2 className="font-semibold text-[var(--color-text)] text-sm mt-1 truncate" title={order.customerName}>{order.customerName}</h2>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <OrderStatusBadge status={order.orderStatus} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </div>

      <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-[var(--color-border)]">
        <div className="min-w-0">
          <span className="text-xs text-[var(--color-text-subtle)] block">{t('ordersUi.table.total')}</span>
          <span className="font-bold text-base text-[var(--color-text)] whitespace-nowrap" title={order.total.formatted}>{order.total.formatted}</span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onSelect?.(order)}
          className="flex items-center gap-1 text-xs"
          aria-label={t('ordersUi.table.viewDetailOf', { number: order.orderNumber })}
        >
          <span>{t('ordersUi.table.view')}</span>
          <Icon name="ChevronRight" size={14} />
        </Button>
      </div>
    </Card>
  );
};
