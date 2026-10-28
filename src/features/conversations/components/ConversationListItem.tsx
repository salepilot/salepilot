import React from 'react';
import { Bot, User } from 'lucide-react';
import { Badge } from '@/shared/ui';
import { formatRelativeTime, useTranslation } from '@/shared/i18n';
import type { ConversationViewModel } from '../api/mappers';
import { CHANNEL_LABEL } from '../api/conversations.constants';

interface ConversationListItemProps {
  conversation: ConversationViewModel;
  isActive: boolean;
  onClick: () => void;
}

export const ConversationListItem: React.FC<ConversationListItemProps> = ({ conversation, isActive, onClick }) => {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'true' : undefined}
      aria-label={t('conversations.list.openAria', { name: conversation.contactName })}
      className={`w-full text-left p-4 flex gap-3 border-l-4 min-h-11 ${
        isActive ? 'bg-[var(--color-primary-light)] border-[var(--color-primary)]' : 'border-transparent hover:bg-[var(--color-surface-subtle)]'
      }`}
    >
      <div
        aria-hidden="true"
        className="w-12 h-12 rounded-2xl bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] font-bold flex items-center justify-center shrink-0 border border-[var(--color-border)] uppercase"
      >
        {conversation.contactName.charAt(0)}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <h3 className="text-sm truncate font-semibold text-[var(--color-text)]">{conversation.contactName}</h3>
          <span className="text-[11px] text-[var(--color-text-muted)] shrink-0">{formatRelativeTime(conversation.lastMessageAt)}</span>
        </div>

        <div className="flex items-center gap-1.5 mb-1.5">
          {conversation.status !== 'closed' &&
            (conversation.assigneeId ? <User size={12} aria-hidden="true" /> : <Bot size={12} aria-hidden="true" />)}
          <p className={`text-xs truncate ${conversation.unreadCount ? 'font-bold text-[var(--color-text)]' : 'text-[var(--color-text-muted)]'}`}>
            {conversation.lastMessagePreview || t('conversations.no_messages')}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-medium text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] px-2 py-0.5 rounded-md border border-[var(--color-border)]">
              {t(CHANNEL_LABEL[conversation.channel])}
            </span>
            {conversation.status === 'waiting_agent' && (
              <Badge variant="warning" className="text-[11px] px-1.5 py-0">
                {t('conversations.status.waiting')}
              </Badge>
            )}
          </div>

          {conversation.unreadCount > 0 && (
            <span
              aria-label={t('conversations.list.unreadAria', { count: conversation.unreadCount })}
              className="min-w-5 h-5 px-1 rounded-full bg-[var(--color-primary)] text-[var(--color-primary-contrast)] text-[11px] flex items-center justify-center font-bold"
            >
              {conversation.unreadCount > 9 ? t('conversations.list.unreadMany') : conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
};
