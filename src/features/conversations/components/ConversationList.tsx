import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { MessageSquare, Plus } from 'lucide-react';
import { IconButton, Skeleton, ErrorState } from '@/shared/ui';
import { ConversationListItem } from './ConversationListItem';
import { ConversationFilters } from './ConversationFilters';
import type { ConversationViewModel } from '../api/mappers';
import type { ConversationSort, ConversationStatusFilter } from '../api/queryKeys';
import type { ConversationView } from '../api/conversations.constants';

interface ConversationListProps {
  conversations: ConversationViewModel[];
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  view: ConversationView;
  onViewChange: (val: ConversationView) => void;
  statusFilter: ConversationStatusFilter | 'all';
  onStatusFilterChange: (val: ConversationStatusFilter | 'all') => void;
  sort: ConversationSort;
  onSortChange: (val: ConversationSort) => void;
  unreplied: boolean;
  onUnrepliedChange: (val: boolean) => void;
  onClearFilters: () => void;
  onNewLeadClick: () => void;
  canCreateLead: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  isLoading,
  error,
  onRetry,
  activeChatId,
  onSelectChat,
  searchTerm,
  onSearchChange,
  view,
  onViewChange,
  statusFilter,
  onStatusFilterChange,
  sort,
  onSortChange,
  unreplied,
  onUnrepliedChange,
  onClearFilters,
  onNewLeadClick,
  canCreateLead,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}) => {
  const { t } = useTranslation();

  return (
    <section aria-label={t('conversations.list.label')} className="w-full lg:w-96 border-r border-[var(--color-border)] flex flex-col bg-[var(--color-surface)] h-full overflow-hidden">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
            <MessageSquare size={19} />
          </span>
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight text-[var(--color-text)]">{t('conversations.title')}</h1>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">{t('conversations.subtitle')}</p>
          </div>
        </div>
        {canCreateLead && (
          <IconButton icon={<Plus size={19} aria-hidden="true" />} onClick={onNewLeadClick} variant="outline" aria-label={t('conversations.new_lead')} />
        )}
      </div>

      <ConversationFilters
        searchTerm={searchTerm}
        onSearchChange={onSearchChange}
        view={view}
        onViewChange={onViewChange}
        statusFilter={statusFilter}
        onStatusFilterChange={onStatusFilterChange}
        sort={sort}
        onSortChange={onSortChange}
        unreplied={unreplied}
        onUnrepliedChange={onUnrepliedChange}
        onClearFilters={onClearFilters}
      />

      <div className="flex-1 overflow-y-auto scroll-thin divide-y divide-[var(--color-border)]">
        {isLoading ? (
          <div role="status" aria-busy="true" className="p-4 space-y-3">
            <span className="sr-only">{t('common.loading')}</span>
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} title={t('conversations.list.loadError')} message={t('conversations.list.loadErrorDesc')} onRetry={onRetry} />
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 p-8 text-center gap-4">
            <MessageSquare size={32} aria-hidden="true" className="text-[var(--color-text-subtle)]" />
            <div>
              <p className="text-[var(--color-text)] font-medium">{t('conversations.empty.title')}</p>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">{t('conversations.empty.description')}</p>
            </div>
          </div>
        ) : (
          <>
            {conversations.map((chat) => (
              <ConversationListItem key={chat.id} conversation={chat} isActive={chat.id === activeChatId} onClick={() => onSelectChat(chat.id)} />
            ))}

            {hasNextPage && (
              <div className="p-4 flex justify-center">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={isFetchingNextPage}
                  className="min-h-11 px-4 text-xs font-medium text-[var(--color-primary)] underline disabled:text-[var(--color-text-subtle)]"
                >
                  {isFetchingNextPage ? t('common.loading') : t('common.load_more')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};
