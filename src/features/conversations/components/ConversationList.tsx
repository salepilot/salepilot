import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, EmptyState, IconButton, Skeleton, ErrorState, Icon } from '@/shared/ui';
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
  const hasFilters = Boolean(searchTerm) || statusFilter !== 'all' || unreplied || view !== 'all';

  return (
    <section aria-label={t('conversations.list.label')} className="flex h-full w-full flex-col overflow-hidden border-r border-[var(--color-border)] bg-[var(--color-surface)] lg:w-80 xl:w-96">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
            <Icon name="MessageSquare" size={19} />
          </span>
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight text-[var(--color-text)]">{t('conversations.title')}</h1>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">{t('conversations.subtitle')}</p>
          </div>
        </div>
        {canCreateLead && (
          <IconButton icon={<Icon name="Plus" size={19} />} onClick={onNewLeadClick} variant="outline" aria-label={t('conversations.new_lead')} />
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
          <EmptyState
            className="m-4 border-solid"
            icon={<Icon name={hasFilters ? 'SearchX' : 'MessageSquare'} size={24} />}
            headingLevel="h2"
            title={hasFilters ? t('conversations.empty.noResultsTitle') : t('conversations.empty.title')}
            description={hasFilters ? t('conversations.empty.description') : t('conversations.empty.noChatsDesc')}
            actionLabel={hasFilters ? t('conversations.filters.clear') : canCreateLead ? t('conversations.new_lead') : undefined}
            actionIcon={<Icon name={hasFilters ? 'FunnelX' : 'Plus'} size={14} />}
            onAction={hasFilters ? onClearFilters : canCreateLead ? onNewLeadClick : undefined}
          />
        ) : (
          <>
            {conversations.map((chat) => (
              <ConversationListItem key={chat.id} conversation={chat} isActive={chat.id === activeChatId} onClick={() => onSelectChat(chat.id)} />
            ))}

            {hasNextPage && (
              <div className="p-4 flex justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onLoadMore}
                  isLoading={isFetchingNextPage}
                  className="text-xs"
                >
                  <Icon name="ChevronDown" size={14} />
                  <span>{t('common.load_more')}</span>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};
