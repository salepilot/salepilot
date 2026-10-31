import React from 'react';
import { Icon, TextLink } from '@/shared/ui';
import { ProductImage } from '@/shared/ui/commerce/atoms';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { DeliveryStatus } from './DeliveryStatus';
import { BookingEventNotice, WaitlistEventNotice } from './BookingEventNotice';
import { OrderEventNotice } from './OrderEventNotice';
import type { MessageViewModel } from '../api/mappers';

interface MessageBubbleProps {
  message: MessageViewModel;
  onRetry?: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(({ message, onRetry }) => {
  const { t } = useTranslation();
  if (message.type === 'order_event' && message.orderEvent) return <OrderEventNotice message={message} />;
  if (message.type === 'booking_event' && message.bookingEvent) return <BookingEventNotice message={message} />;
  if (message.type === 'waitlist_event' && message.waitlistEvent) return <WaitlistEventNotice message={message} />;

  const isCustomer = message.author === 'customer';
  const isBot = message.author === 'bot' || message.author === 'system';

  const authorLabel = isBot
    ? message.author === 'system'
      ? t('conversations.messages.system')
      : t('conversations.messages.botName')
    : message.author === 'agent'
      ? t('conversations.messages.agent')
      : t('conversations.messages.customer');

  const caption = message.text ? <p className="whitespace-pre-wrap break-words">{message.text}</p> : null;

  const renderContent = () => {
    switch (message.type) {
      case 'image':
        return (
          <div className="space-y-2">
            {message.mediaUrl && (
              <ProductImage
                src={message.mediaUrl}
                alt={t('conversations.messages.sentImage')}
                aspectRatio="free"
                className="rounded-lg max-w-full max-h-64 border border-[var(--color-border)]"
              />
            )}
            {caption}
          </div>
        );
      case 'location':
        return (
          <div className="space-y-2">
            <div className="bg-[var(--color-surface-subtle)] rounded-lg p-3 flex items-center gap-3 border border-[var(--color-border)] text-[var(--color-text)]">
              <Icon name="MapPin" size={20} className="shrink-0 text-[var(--color-primary)]" />
              <p className="text-xs font-bold">{t('conversations.messages.locationShared')}</p>
            </div>
            {caption}
          </div>
        );
      case 'audio':
      case 'video':
      case 'document':
        return (
          <div className="space-y-2">
            <p className="flex items-center gap-2 font-medium">
              <Icon name="FileText" size={16} />
              {t(message.type === 'audio' ? 'conversations.messages.audio' : message.type === 'video' ? 'conversations.messages.video' : 'conversations.messages.document')}
            </p>
            {message.mediaUrl && (
              <TextLink href={message.mediaUrl} external tone="inherit" className="text-xs">
                {t('conversations.messages.openMedia')}
              </TextLink>
            )}
            {caption}
          </div>
        );
      default:
        return <p className="whitespace-pre-wrap break-words leading-relaxed">{message.text}</p>;
    }
  };

  return (
    <div className={`mb-4 flex w-full ${isCustomer ? 'justify-start' : 'justify-end'}`}>
      <div className={`flex flex-col max-w-[85%] lg:max-w-[70%] ${isCustomer ? 'items-start' : 'items-end'}`}>
        <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
          {isBot ? <Icon name="Bot" size={12} /> : <Icon name="User" size={12} />}
          <span>{authorLabel}</span>
        </div>

        <div
          className={`rounded-2xl border px-4 py-3 text-sm shadow-sm ${
            isCustomer
              ? 'rounded-tl-md border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
              : isBot
                ? 'rounded-tr-md border-[var(--color-border)] bg-[var(--color-info-bg)] text-[var(--color-info-text)]'
                : 'rounded-tr-md border-transparent bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
          }`}
        >
          {renderContent()}

          <div className="mt-2 flex items-center justify-end gap-1.5 border-t border-current/10 pt-1.5 text-[10px] opacity-80">
            <span>{formatDateTime(message.createdAt, { dateStyle: undefined, timeStyle: 'short' })}</span>
            {!isCustomer && <DeliveryStatus status={message.status} onRetry={onRetry} />}
          </div>
        </div>
      </div>
    </div>
  );
});
