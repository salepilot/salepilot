import React from 'react';
import { Bot, User } from 'lucide-react';
import { Badge } from '@/shared/ui';
import { formatRelativeTime, useTranslation } from '@/shared/i18n';
import { type ConversationViewModel } from '../api/mappers';

interface ConversationListItemProps {
  conversation: ConversationViewModel;
  isActive: boolean;
  onClick: () => void;
}

export const ConversationListItem: React.FC<ConversationListItemProps> = ({
  conversation,
  isActive,
  onClick,
}) => {
  const { t } = useTranslation();

  const getStatusIcon = () => {
    if (conversation.status === 'closed') return null;
    if (conversation.assigneeId) return <User size={12} className="text-primary" />;
    return <Bot size={12} className="text-indigo-500" />;
  };

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      className={`p-4 cursor-pointer transition-all flex gap-3 relative border-l-4 ${
        isActive 
          ? 'bg-indigo-50/60 border-primary' 
          : 'hover:bg-[var(--color-surface-subtle)] border-transparent'
      }`}
    >
      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-gray-100 to-gray-200 text-[var(--color-text-muted)] font-bold flex items-center justify-center shrink-0 shadow-xs border border-[var(--color-border)] uppercase overflow-hidden">
        {conversation.contactName.charAt(0)}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <h3 className={`text-sm truncate font-semibold ${isActive ? 'text-primary' : 'text-[var(--color-text)]'}`}>
            {conversation.contactName}
          </h3>
          <span className="text-[10px] text-[var(--color-text-subtle)] shrink-0">
            {formatRelativeTime(conversation.lastMessage?.createdAt || conversation.updatedAt)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 mb-1.5">
          {getStatusIcon()}
          <p className={`text-xs truncate ${conversation.unreadCount ? 'font-bold text-[var(--color-text)]' : 'text-[var(--color-text-muted)]'}`}>
            {conversation.lastMessage?.text || t('conversations.no_messages')}
          </p>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-medium text-[var(--color-text-subtle)] bg-[var(--color-surface-subtle)] px-2 py-0.5 rounded-md border border-[var(--color-border)] capitalize">
              {conversation.channel.replace('_', ' ')}
            </span>
            {conversation.status === 'pending' && (
              <Badge variant="warning" className="text-[9px] px-1.5 py-0">
                {t('conversations.status.waiting')}
              </Badge>
            )}
          </div>
          
          {conversation.unreadCount ? (
            <div className="w-5 h-5 rounded-full bg-primary text-white text-[10px] flex items-center justify-center font-bold animate-pulse">
              {conversation.unreadCount > 9 ? '9+' : conversation.unreadCount}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
