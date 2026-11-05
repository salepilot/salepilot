import React from 'react';
import { Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import type { OrderViewModel } from '../api/mappers';
import { PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from '../api/orderLabels.constants';

interface OrderTimelineProps {
  order: OrderViewModel;
}

interface TimelineEvent {
  id: string;
  title: string;
  /** Solo se muestra fecha cuando el servidor la informa; no se inventan fechas. */
  date?: Date | undefined;
  description: string;
  icon: React.ReactNode;
}

const TIMELINE_IDS = { created: 'created', payment: 'payment', shipped: 'shipped', delivered: 'delivered' } as const;

export const OrderTimeline: React.FC<OrderTimelineProps> = ({ order }) => {
  const { t } = useTranslation();
  const isPaid = order.paymentStatus === 'paid';
  const isShipped = order.orderStatus === 'shipped' || order.orderStatus === 'delivered';
  const isDelivered = order.orderStatus === 'delivered';
  const isCancelled = order.orderStatus === 'cancelled';

  const events: TimelineEvent[] = [
    {
      id: TIMELINE_IDS.created,
      title: t('ordersUi.timeline.created'),
      date: order.createdAt,
      description: t('ordersUi.timeline.createdDesc', { number: order.orderNumber }),
      icon: <Icon name="Clock" size={16} className="text-[var(--color-primary)]" />,
    },
    {
      id: TIMELINE_IDS.payment,
      title: `${t('ordersUi.timeline.payment')}: ${t(PAYMENT_STATUS_LABEL[order.paymentStatus])}`,
      date: order.paidAt,
      description: [
        t('ordersUi.timeline.paymentMethodDesc', { method: t(PAYMENT_METHOD_LABEL[order.paymentMethod]) }),
        order.paidAt ? t('ordersUi.timeline.paymentPaidOn', { date: formatDate(order.paidAt) }) : '',
      ]
        .filter(Boolean)
        .join(' '),
      icon: isPaid ? (
        <Icon name="CircleCheck" size={16} className="text-[var(--color-success-text)]" />
      ) : (
        <Icon name="CircleAlert" size={16} className="text-[var(--color-warning-text)]" />
      ),
    },
    {
      id: TIMELINE_IDS.shipped,
      title: t('ordersUi.timeline.shipping'),
      description: [
        t('ordersUi.timeline.shippingTo', { address: order.shippingAddress.address, city: order.shippingAddress.city }),
        isShipped && order.trackingNumber
          ? t('ordersUi.timeline.shippingTracking', { tracking: order.trackingNumber, carrier: order.carrier ?? '' })
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      icon: <Icon name="Truck" size={16} className={isShipped ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-subtle)]'} />,
    },
    {
      id: TIMELINE_IDS.delivered,
      title: t('ordersUi.timeline.delivered'),
      description: isDelivered
        ? t('ordersUi.timeline.deliveredDone')
        : isCancelled
          ? t('ordersUi.timeline.deliveredCancelled')
          : t('ordersUi.timeline.deliveredPending'),
      icon: <Icon name="PackageCheck" size={16} className={isDelivered ? 'text-[var(--color-success-text)]' : 'text-[var(--color-text-subtle)]'} />,
    },
  ];

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-[var(--color-text)] text-sm">{t('ordersUi.timeline.title')}</h3>
      <ol className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[var(--color-border)]">
        {events.map((event) => (
          <li key={event.id} className="relative flex flex-col gap-0.5">
            <div className="absolute -left-6 top-0.5 p-1 bg-[var(--color-surface)] rounded-full border border-[var(--color-border)]">
              {event.icon}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-sm text-[var(--color-text)]">{event.title}</span>
              {event.date && <span className="text-xs text-[var(--color-text-subtle)]">{formatDate(event.date)}</span>}
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">{event.description}</p>
          </li>
        ))}
      </ol>
    </div>
  );
};
