import React from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Badge, Icon } from '@/shared/ui';
import { formatRelativeTime, useTranslation } from '@/shared/i18n';
import type { ConversationViewModel } from '../api/mappers';
import { CHANNEL_LABEL, CONVERSATION_STATUS_LABEL, CONVERSATION_STATUS_VARIANT } from '../api/conversations.constants';

interface ConversationListItemProps {
  conversation: ConversationViewModel;
  isActive: boolean;
  onClick: () => void;
}

export const ConversationListItem: React.FC<ConversationListItemProps> = ({ conversation, isActive, onClick }) => {
  const { t } = useTranslation();
  const LastMessageIcon = conversation.lastMessageDirection === 'inbound' ? ArrowDownLeft : ArrowUpRight;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'true' : undefined}
      aria-label={t('conversations.list.openAria', { name: conversation.contactName })}
      className={`group w-full text-left p-4 flex gap-3 border-l-4 min-h-11 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)] ${
        isActive ? 'bg-[var(--color-primary-light)] border-[var(--color-primary)]' : 'border-transparent hover:bg-[var(--color-surface-subtle)]'
      }`}
    >
      <div
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-primary-light)] font-bold uppercase text-[var(--color-primary)]"
      >
        {conversation.contactName.charAt(0)}
      </div>

      <div className="flex-1 min-w-0">
        <div className="mb-1 flex items-center justify-between gap-2">
          <h3 className="truncate text-sm font-semibold text-[var(--color-text)] group-hover:text-[var(--color-primary)]">{conversation.contactName}</h3>
          <span className="shrink-0 text-[11px] text-[var(--color-text-muted)]">{formatRelativeTime(conversation.lastMessageAt)}</span>
        </div>

        <div className="mb-2 flex items-center gap-1.5">
          <Icon icon={LastMessageIcon} size="xs" variant="muted" aria-hidden="true" className="shrink-0" />
          <span className="sr-only">
            {t(conversation.lastMessageDirection === 'inbound' ? 'conversations.messages.incoming' : 'conversations.messages.outgoing')}
          </span>
          <p className={`text-xs truncate ${conversation.unreadCount ? 'font-bold text-[var(--color-text)]' : 'text-[var(--color-text-muted)]'}`}>
            {conversation.lastMessagePreview || t('conversations.no_messages')}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 flex-wrap">
            <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-text-muted)]">
              {t(CHANNEL_LABEL[conversation.channel])}
            </span>
            <Badge variant={CONVERSATION_STATUS_VARIANT[conversation.status]} size="sm">
              {t(CONVERSATION_STATUS_LABEL[conversation.status])}
            </Badge>
          </div>

          {conversation.unreadCount > 0 && (
            <span
              aria-label={t('conversations.list.unreadAria', { count: conversation.unreadCount })}
              className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[11px] font-bold text-[var(--color-primary-contrast)] shadow-sm"
            >
              {conversation.unreadCount > 9 ? t('conversations.list.unreadMany') : conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
};
