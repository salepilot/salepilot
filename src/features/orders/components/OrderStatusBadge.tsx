import React from 'react';
import { Badge, Icon, type IconName } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { OrderStatus } from '../api/orders.constants';

type Variant = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

const STATUS_CONFIG: Record<OrderStatus, { label: TranslationKey; Icon: IconName; variant: Variant }> = {
  pending_confirmation: { label: 'ordersUi.status.pending_confirmation', Icon: 'Clock', variant: 'warning' },
  confirmed: { label: 'ordersUi.status.confirmed', Icon: 'CircleCheck', variant: 'primary' },
  preparing: { label: 'ordersUi.status.preparing', Icon: 'Package', variant: 'neutral' },
  shipped: { label: 'ordersUi.status.shipped', Icon: 'Truck', variant: 'primary' },
  delivered: { label: 'ordersUi.status.delivered', Icon: 'CircleCheck', variant: 'success' },
  cancelled: { label: 'ordersUi.status.cancelled', Icon: 'CircleX', variant: 'danger' },
  returned: { label: 'ordersUi.status.returned', Icon: 'RotateCcw', variant: 'danger' },
};

/** El estado se comunica con texto e icono, no solo con color. */
export const OrderStatusBadge: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const config = STATUS_CONFIG[status];
  const iconName = config?.Icon ?? 'CircleAlert';
  return (
    <Badge variant={config?.variant ?? 'neutral'} className="inline-flex items-center gap-1 font-medium">
      <Icon name={iconName} size={12} />
      <span>{config ? t(config.label) : status}</span>
    </Badge>
  );
};
