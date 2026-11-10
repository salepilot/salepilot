import React from 'react';
import { Icon } from '@/shared/ui';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { DeliveryStatus } from './DeliveryStatus';
import { MessageContent } from './MessageContent';
import { BookingEventNotice, WaitlistEventNotice } from './BookingEventNotice';
import { OrderEventNotice } from './OrderEventNotice';
import type { MessageViewModel } from '../api/mappers';

interface MessageBubbleProps {
  message: MessageViewModel;
  onRetry?: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(({ message, onRetry }) => {
  const { t } = useTranslation();
  const authorId = React.useId();
  // Cada mensaje es un artículo: el lector lo agrupa, lo nombra por su autor y permite saltar de uno a otro.
  const notice = (content: React.ReactNode) => <article aria-label={t('conversations.messages.system')}>{content}</article>;
  if (message.type === 'order_event' && message.orderEvent) return notice(<OrderEventNotice message={message} />);
  if (message.type === 'booking_event' && message.bookingEvent) return notice(<BookingEventNotice message={message} />);
  if (message.type === 'waitlist_event' && message.waitlistEvent) return notice(<WaitlistEventNotice message={message} />);

  const isCustomer = message.author === 'customer';
  const isSystem = message.author === 'system';
  const isBot = message.author === 'bot';

  const authorLabel = isSystem
    ? t('conversations.messages.system')
    : isBot
      ? t('conversations.messages.botName')
      : message.author === 'agent'
        ? t('conversations.messages.agent')
        : t('conversations.messages.customer');

  return (
    <article aria-labelledby={authorId} className={`mb-4 flex w-full ${isCustomer ? 'justify-start' : 'justify-end'}`}>
      <div className={`flex flex-col max-w-[85%] lg:max-w-[70%] ${isCustomer ? 'items-start' : 'items-end'}`}>
        <div id={authorId} className="mb-1 flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
          {isSystem ? <Icon name="Info" size={12} /> : isBot ? <Icon name="Bot" size={12} /> : <Icon name="User" size={12} />}
          <span>{authorLabel}</span>
        </div>

        <div
          className={`rounded-2xl border px-4 py-3 text-sm shadow-sm ${
            isCustomer
              ? 'rounded-tl-md border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
              : isSystem
                ? 'rounded-tr-md border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]'
                : isBot
                  ? 'rounded-tr-md border-[var(--color-border)] bg-[var(--color-info-bg)] text-[var(--color-info-text)]'
                  : 'rounded-tr-md border-transparent bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
          }`}
        >
          <MessageContent message={message} />

          <div className="mt-2 flex items-center justify-end gap-1.5 border-t border-current/10 pt-1.5 text-xs">
            <span>{formatDateTime(message.createdAt, { dateStyle: undefined, timeStyle: 'short' })}</span>
            {!isCustomer && <DeliveryStatus status={message.status} onRetry={onRetry} />}
          </div>
        </div>
      </div>
    </article>
  );
});
