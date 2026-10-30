import React from 'react';
import { Card, Button, Icon } from '@/shared/ui';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import type { OrderViewModel } from '../api/mappers';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';

interface OrderCardProps {
  order: OrderViewModel;
  onSelect?: (order: OrderViewModel) => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, onSelect }) => {
  const { t } = useTranslation();

  return (
    <Card className="p-4 flex flex-col justify-between space-y-3 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0">
          <span className="text-xs font-mono font-bold text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] px-2 py-0.5 rounded-md">
            {order.orderNumber}
          </span>
          <h3 className="font-semibold text-[var(--color-text)] text-sm mt-1 truncate">{order.customerName}</h3>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <OrderStatusBadge status={order.orderStatus} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </div>

      <div className="flex justify-between items-center pt-2 border-t border-[var(--color-border)]">
        <div>
          <span className="text-xs text-[var(--color-text-subtle)] block">{t('ordersUi.table.total')}</span>
          <span className="font-bold text-base text-[var(--color-text)]">{order.total.formatted}</span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onSelect?.(order)}
          className="flex items-center gap-1 text-xs"
          aria-label={t('ordersUi.table.viewDetailOf', { number: order.orderNumber })}
        >
          <span>{t('ordersUi.table.view')}</span>
          <Icon icon={ChevronRight} size="xs" aria-hidden="true" />
        </Button>
      </div>
    </Card>
  );
};
