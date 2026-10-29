import React from 'react';
import { Bot, User } from 'lucide-react';
import { Badge } from '@/shared/ui';
import { formatRelativeTime, useTranslation } from '@/shared/i18n';
import { type ConversationViewModel } from '../api/mappers';

export interface ConversationListItemProps {
  conversation: ConversationViewModel;
  isActive?: boolean;
  isSelected?: boolean;
  onClick?: () => void;
}

export const ConversationListItem: React.FC<ConversationListItemProps> = ({
  conversation,
  isActive: propIsActive,
  isSelected,
  onClick,
}) => {
  const isActive = propIsActive ?? isSelected ?? false;
  const handleClick = onClick ?? (() => {});
  const { t } = useTranslation();

  const getStatusIcon = () => {
    if (conversation.status === 'closed') return null;
    if (conversation.assigneeId) return <User size={12} className="text-primary" />;
    return <Bot size={12} className="text-indigo-500" />;
  };

  return (
    <div
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleClick()}
      className={`p-4 cursor-pointer transition-all flex gap-3 relative border-l-4 ${
        isActive 
          ? 'bg-indigo-50/60 border-primary' 
          : 'hover:bg-gray-50 border-transparent'
      }`}
    >
      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-gray-100 to-gray-200 text-gray-600 font-bold flex items-center justify-center shrink-0 shadow-xs border border-gray-100 uppercase overflow-hidden">
        {conversation.contactName.charAt(0)}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <h3 className={`text-sm truncate font-semibold ${isActive ? 'text-primary' : 'text-gray-900'}`}>
            {conversation.contactName}
          </h3>
          <span className="text-[10px] text-gray-400 shrink-0">
            {formatRelativeTime(conversation.lastMessage?.createdAt || conversation.updatedAt)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 mb-1.5">
          {getStatusIcon()}
          <p className={`text-xs truncate ${conversation.unreadCount ? 'font-bold text-gray-900' : 'text-gray-500'}`}>
            {conversation.lastMessage?.text || t('conversations.no_messages', 'Sin mensajes')}
          </p>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-medium text-gray-400 bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100 capitalize">
              {conversation.channel.replace('_', ' ')}
            </span>
            {conversation.status === 'pending' && (
              <Badge variant="warning" className="text-[9px] px-1.5 py-0">
                {t('conversations.status.waiting', 'Esperando')}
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
