import React from 'react';
import { Icon, TextLink } from '@/shared/ui';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { LOCALE } from '@/shared/i18n/format.constants';
import { panelPath } from '@/shared/navigation';
import type { MessageViewModel } from '../api/mappers';
import { CONTACT_ORDER_PAYMENT_LABEL, CONTACT_ORDER_STATUS_LABEL } from '../api/contactOrders.constants';

/** Separador visual entre el enlace y la hora; no se lee en voz alta. */
const SEPARATOR = '·';

interface OrderEventNoticeProps {
  message: MessageViewModel;
}

/**
 * Aviso de sistema de un pedido dentro del chat. Se dibuja con los campos estructurados del
 * servidor y el catálogo de textos; el bot no confirma ventas, esto solo refleja el estado real.
 */
export const OrderEventNotice: React.FC<OrderEventNoticeProps> = ({ message }) => {
  const { t } = useTranslation();
  const event = message.orderEvent;
  if (!event) return null;

  const status = t(CONTACT_ORDER_STATUS_LABEL[event.orderStatus]).toLocaleLowerCase(LOCALE);
  const previous = event.previousOrderStatus ? t(CONTACT_ORDER_STATUS_LABEL[event.previousOrderStatus]).toLocaleLowerCase(LOCALE) : null;
  const payment = t(CONTACT_ORDER_PAYMENT_LABEL[event.paymentStatus]).toLocaleLowerCase(LOCALE);

  const text =
    event.kind === 'created'
      ? t('conversations.orderEvent.created', { number: event.orderNumber })
      : event.kind === 'payment_changed'
        ? t('conversations.orderEvent.paymentChanged', { number: event.orderNumber, status: payment })
        : previous
          ? t('conversations.orderEvent.statusChanged', { number: event.orderNumber, from: previous, to: status })
          : t('conversations.orderEvent.statusNow', { number: event.orderNumber, to: status });

  return (
    <div className="mb-4 flex w-full justify-center px-2">
      <div className="flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs text-[var(--color-text-muted)]">
        <Icon name="ShoppingBag" size={14} className="shrink-0 text-[var(--color-primary)]" />
        <span className="font-medium text-[var(--color-text)]">{text}</span>
        <TextLink to={panelPath.order(event.orderId)} className="text-xs">
          {t('conversations.orderEvent.open')}
        </TextLink>
        <span aria-hidden="true">{SEPARATOR}</span>
        <time dateTime={message.createdAt.toISOString()}>
          {formatDateTime(message.createdAt, { dateStyle: undefined, timeStyle: 'short' })}
        </time>
      </div>
    </div>
  );
};
