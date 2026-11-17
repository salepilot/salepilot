import React from 'react';
import { ChatBubble, Icon, SourcesFooter } from '@/shared/ui';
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

  // Aviso de sistema: píldora centrada, distinta de la burbuja del bot (patrón de WhatsApp).
  if (isSystem) {
    return (
      <article aria-labelledby={authorId} className="mb-3 flex w-full justify-center">
        <div className="flex max-w-[90%] flex-col items-center gap-1 rounded-lg bg-[var(--color-surface)] px-3 py-1.5 text-center text-xs text-[var(--color-text-muted)] shadow-sm">
          <span id={authorId} className="flex items-center gap-1 font-semibold">
            <Icon name="Info" size={12} />
            {authorLabel}
          </span>
          <MessageContent message={message} />
        </div>
      </article>
    );
  }

  return (
    <ChatBubble
      side={isCustomer ? 'incoming' : 'outgoing'}
      tone={isCustomer ? 'surface' : isBot ? 'info' : 'brand'}
      author={authorLabel}
      authorIcon={<Icon name={isBot ? 'Bot' : 'User'} size={12} />}
      time={formatDateTime(message.createdAt, { dateStyle: undefined, timeStyle: 'short' })}
      status={!isCustomer ? <DeliveryStatus status={message.status} onRetry={onRetry} /> : null}
    >
      <MessageContent message={message} />
      {isBot && <SourcesFooter sources={message.sources} confidence={message.confidence} />}
    </ChatBubble>
  );
});
