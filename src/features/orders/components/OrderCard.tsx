import React from 'react';
import { Card, IconButton, Icon, LinkButton, MoneyText } from '@/shared/ui';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import type { OrderViewModel } from '../api/mappers';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';

interface OrderCardProps {
  order: OrderViewModel;
  onSelect?: (order: OrderViewModel) => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, onSelect }) => {
  const { t } = useTranslation();
  const chatLabel = t('ordersUi.table.viewConversation', { number: order.orderNumber });
  const detailLabel = t('ordersUi.table.viewDetailOf', { number: order.orderNumber });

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
          <MoneyText amount={order.total.amount} size="md" className="font-bold" />
        </div>

        <div className="flex items-center gap-2">
          {order.conversationId && (
            <LinkButton
              to={panelPath.conversation(order.conversationId)}
              variant="outline"
              size="md"
              aria-label={chatLabel}
              title={chatLabel}
            >
              <Icon name="MessageSquare" size={16} />
            </LinkButton>
          )}
          <IconButton variant="outline" onClick={() => onSelect?.(order)} aria-label={detailLabel} title={detailLabel}>
            <Icon name="Eye" size={16} />
          </IconButton>
        </div>
      </div>
    </Card>
  );
};
