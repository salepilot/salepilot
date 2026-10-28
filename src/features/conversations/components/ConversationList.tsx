import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { MessageSquare, Plus } from 'lucide-react';
import { IconButton, Spinner } from '@/shared/ui';
import { ConversationListItem } from './ConversationListItem';
import { ConversationFilters } from './ConversationFilters';
import { type ConversationViewModel } from '../api/mappers';
import { type ConversationStatusFilter } from '../api/queryKeys';

interface ConversationListProps {
  conversations: ConversationViewModel[];
  isLoading: boolean;
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  statusFilter: ConversationStatusFilter | 'all';
  onStatusFilterChange: (val: ConversationStatusFilter | 'all') => void;
  onNewLeadClick: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  isLoading,
  activeChatId,
  onSelectChat,
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onNewLeadClick,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}) => {
  const { t } = useTranslation();

  return (
    <div className="w-full lg:w-96 border-r border-[var(--color-border)] flex flex-col bg-[var(--color-surface)] h-full overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between bg-[var(--color-surface)] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <MessageSquare size={20} />
          </div>
          <div>
            <h1 className="font-bold text-[var(--color-text)] text-base leading-tight">
              {t('conversations.title')}
            </h1>
            <p className="text-[10px] text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
              {t('conversations.subtitle')}
            </p>
          </div>
        </div>
        <IconButton 
          icon={<Plus size={20} />} 
          onClick={onNewLeadClick}
          variant="ghost"
          className="text-primary hover:bg-primary/5"
          aria-label={t('conversations.new_lead')}
        />
      </div>

      <ConversationFilters 
        searchTerm={searchTerm}
        onSearchChange={onSearchChange}
        statusFilter={statusFilter}
        onStatusFilterChange={onStatusFilterChange}
      />

      {/* List content */}
      <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-gray-50">
        {isLoading && conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3 text-[var(--color-text-subtle)]">
            <Spinner size="lg" />
            <p className="text-sm">{t('common.loading')}</p>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 p-8 text-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[var(--color-surface-subtle)] flex items-center justify-center text-[var(--color-text-subtle)]">
              <MessageSquare size={32} />
            </div>
            <div>
              <p className="text-[var(--color-text)] font-medium">{t('conversations.empty.title')}</p>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">
                {t('conversations.empty.description')}
              </p>
            </div>
          </div>
        ) : (
          <>
            {conversations.map((chat) => (
              <ConversationListItem
                key={chat.id}
                conversation={chat}
                isActive={chat.id === activeChatId}
                onClick={() => onSelectChat(chat.id)}
              />
            ))}
            
            {hasNextPage && (
              <div className="p-4 flex justify-center">
                <button
                  onClick={onLoadMore}
                  disabled={isFetchingNextPage}
                  className="text-xs font-medium text-primary hover:underline disabled:text-[var(--color-text-subtle)]"
                >
                  {isFetchingNextPage ? t('common.loading') : t('common.load_more')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
