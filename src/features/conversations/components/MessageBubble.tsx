import React from 'react';
import { Bot, User, MapPin, Play } from 'lucide-react';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { DeliveryStatus } from './DeliveryStatus';
import { type MessageViewModel } from '../api/mappers';

interface MessageBubbleProps {
  message: MessageViewModel;
  onRetry?: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(({ message, onRetry }) => {
  const { t } = useTranslation();
  const isCustomer = message.sender === 'customer';
  const isBot = message.sender === 'bot';

  const renderContent = () => {
    switch (message.type) {
      case 'image':
        return (
          <div className="space-y-2">
            <img 
              src={message.mediaUrl} 
              alt={t('conversations.messages.sentImage')} 
              className="rounded-lg max-w-full max-h-64 object-cover border border-[var(--color-border)] shadow-xs"
              loading="lazy"
            />
            {message.text && <p className="whitespace-pre-wrap">{message.text}</p>}
          </div>
        );
      case 'location':
        return (
          <div className="space-y-2">
            <div className="bg-[var(--color-surface-subtle)] rounded-lg p-3 flex items-center gap-3 border border-[var(--color-border)]">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <MapPin size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate">{t('conversations.messages.locationShared')}</p>
                <p className="text-[10px] text-[var(--color-text-muted)] truncate">{t('conversations.messages.viewOnMap')}</p>
              </div>
            </div>
            {message.text && <p className="whitespace-pre-wrap">{message.text}</p>}
          </div>
        );
      case 'audio':
        return (
          <div className="flex items-center gap-3 bg-[var(--color-surface-subtle)]/50 rounded-lg p-2 border border-[var(--color-border)] min-w-[200px]">
            <button className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center shrink-0 shadow-xs">
              <Play size={14} fill="currentColor" />
            </button>
            <div className="flex-1 h-1.5 bg-[var(--color-border)] rounded-full relative">
              <div className="absolute inset-y-0 left-0 w-1/3 bg-primary rounded-full" />
            </div>
            <span className="text-[10px] text-[var(--color-text-muted)] font-mono">0:45</span>
          </div>
        );
      case 'interactive':
        return (
          <div className="space-y-2">
            {message.text && <p className="whitespace-pre-wrap font-bold">{message.text}</p>}
            <div className="flex flex-col gap-1.5">
              {((message.metadata?.buttons as { title: string }[]) || []).map((btn, i: number) => (
                <div key={i} className="bg-[var(--color-surface)] border border-[var(--color-border)] text-primary py-2 px-3 rounded-lg text-xs font-semibold text-center shadow-xs">
                  {btn.title}
                </div>
              ))}
            </div>
          </div>
        );
      default:
        return <p className="whitespace-pre-wrap break-words leading-relaxed">{message.text}</p>;
    }
  };

  return (
    <div className={`flex w-full mb-4 ${isCustomer ? 'justify-start' : 'justify-end'}`}>
      <div className={`flex flex-col max-w-[85%] lg:max-w-[70%] ${isCustomer ? 'items-start' : 'items-end'}`}>
        {!isCustomer && (
          <div className="flex items-center gap-1.5 mb-1 text-[10px] font-bold text-[var(--color-text-subtle)] uppercase tracking-tight px-1">
            {isBot ? (
              <>
                <Bot size={12} className="text-indigo-500" />
                <span>{t('conversations.messages.botName')}</span>
              </>
            ) : (
              <>
                <User size={12} className="text-primary" />
                <span>{message.senderName || t('conversations.status.agent')}</span>
              </>
            )}
          </div>
        )}

        <div
          className={`px-4 py-2.5 rounded-2xl shadow-xs text-sm relative group ${
            isCustomer
              ? 'bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] rounded-bl-xs'
              : isBot
                ? 'bg-indigo-50 text-indigo-950 border border-indigo-100 rounded-br-xs'
                : 'bg-primary text-white rounded-br-xs'
          }`}
        >
          {renderContent()}

          <div
            className={`flex items-center justify-end gap-1.5 mt-1 text-[10px] ${
              isCustomer ? 'text-[var(--color-text-subtle)]' : isBot ? 'text-indigo-400' : 'text-primary-foreground/70'
            }`}
          >
            <span>{formatDateTime(message.createdAt, { dateStyle: undefined, timeStyle: 'short' })}</span>
            {!isCustomer && <DeliveryStatus status={message.status} onRetry={onRetry} />}
          </div>
        </div>
      </div>
    </div>
  );
});
