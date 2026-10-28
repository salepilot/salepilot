import React from 'react';
import { Bot, User, MapPin, FileText } from 'lucide-react';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { DeliveryStatus } from './DeliveryStatus';
import type { MessageViewModel } from '../api/mappers';

interface MessageBubbleProps {
  message: MessageViewModel;
  onRetry?: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(({ message, onRetry }) => {
  const { t } = useTranslation();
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
              <img
                src={message.mediaUrl}
                alt={t('conversations.messages.sentImage')}
                className="rounded-lg max-w-full max-h-64 object-cover border border-[var(--color-border)]"
                loading="lazy"
              />
            )}
            {caption}
          </div>
        );
      case 'location':
        return (
          <div className="space-y-2">
            <div className="bg-[var(--color-surface-subtle)] rounded-lg p-3 flex items-center gap-3 border border-[var(--color-border)] text-[var(--color-text)]">
              <MapPin size={20} aria-hidden="true" className="shrink-0 text-[var(--color-primary)]" />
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
              <FileText size={16} aria-hidden="true" />
              {t(message.type === 'audio' ? 'conversations.messages.audio' : message.type === 'video' ? 'conversations.messages.video' : 'conversations.messages.document')}
            </p>
            {message.mediaUrl && (
              <a href={message.mediaUrl} target="_blank" rel="noopener noreferrer" className="underline text-xs">
                {t('conversations.messages.openMedia')}
              </a>
            )}
            {caption}
          </div>
        );
      default:
        return <p className="whitespace-pre-wrap break-words leading-relaxed">{message.text}</p>;
    }
  };

  return (
    <div className={`flex w-full mb-4 ${isCustomer ? 'justify-start' : 'justify-end'}`}>
      <div className={`flex flex-col max-w-[85%] lg:max-w-[70%] ${isCustomer ? 'items-start' : 'items-end'}`}>
        <div className="flex items-center gap-1.5 mb-1 text-[11px] font-bold text-[var(--color-text-muted)] px-1">
          {isBot ? <Bot size={12} aria-hidden="true" /> : <User size={12} aria-hidden="true" />}
          <span>{authorLabel}</span>
        </div>

        <div
          className={`px-4 py-2.5 rounded-2xl text-sm border ${
            isCustomer
              ? 'bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)]'
              : isBot
                ? 'bg-[var(--color-info-bg)] text-[var(--color-info-text)] border-[var(--color-border)]'
                : 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] border-transparent'
          }`}
        >
          {renderContent()}

          <div className="flex items-center justify-end gap-1.5 mt-1 text-[11px] opacity-80">
            <span>{formatDateTime(message.createdAt, { dateStyle: undefined, timeStyle: 'short' })}</span>
            {!isCustomer && <DeliveryStatus status={message.status} onRetry={onRetry} />}
          </div>
        </div>
      </div>
    </div>
  );
});
