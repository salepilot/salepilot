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
    <div className="w-full lg:w-96 border-r border-gray-100 flex flex-col bg-white h-full overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <MessageSquare size={20} />
          </div>
          <div>
            <h1 className="font-bold text-gray-900 text-base leading-tight">
              {t('conversations.title', 'Conversaciones')}
            </h1>
            <p className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold">
              {t('conversations.subtitle', 'Bandeja de entrada')}
            </p>
          </div>
        </div>
        <IconButton 
          icon={<Plus size={20} />} 
          onClick={onNewLeadClick}
          variant="ghost"
          className="text-primary hover:bg-primary/5"
          aria-label={t('conversations.new_lead', 'Nuevo Lead')}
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
          <div className="flex flex-col items-center justify-center h-64 gap-3 text-gray-400">
            <Spinner size="lg" />
            <p className="text-sm">{t('common.loading', 'Cargando...')}</p>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 p-8 text-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center text-gray-300">
              <MessageSquare size={32} />
            </div>
            <div>
              <p className="text-gray-900 font-medium">{t('conversations.empty.title', 'Sin conversaciones')}</p>
              <p className="text-xs text-gray-500 mt-1">
                {t('conversations.empty.description', 'No encontramos chats que coincidan con tus filtros.')}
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
                  className="text-xs font-medium text-primary hover:underline disabled:text-gray-400"
                >
                  {isFetchingNextPage ? t('common.loading', 'Cargando...') : t('common.load_more', 'Ver más')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
