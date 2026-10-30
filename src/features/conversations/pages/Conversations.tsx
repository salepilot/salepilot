import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { QUERY_PARAM } from '@/app/hooks/useUrlFilters';
import { useRealtimeSync } from '@/shared/realtime/hooks';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { Icon, LinkButton } from '@/shared/ui';
import { ConversationFilters, ConversationList } from '../components';
import { useConversationFilters } from '../hooks';
import {
  ACTIVE_PARAM,
  SORT_PARAM,
  STATUS_PARAM,
  UNREPLIED_PARAM,
  VIEW_PARAM,
  conversationNewPath,
  conversationPath,
} from '../api/conversations.constants';

/** Maestro de la bandeja: la lista con sus filtros. Cada fila abre la ficha en `/conversations/:id`. */
export const Conversations: React.FC = () => {
  const { t } = useTranslation();
  const { search } = useLocation();
  const navigate = useNavigate();
  const { user } = useRBAC();
  useRealtimeSync();

  const { setParam, setMultipleParams, query, setQuery, statusFilter, view, sort, unreplied, listQuery, conversations, isWaitingForUser } =
    useConversationFilters();
  const canCreateLead = user?.role ? can(user.role, 'contacts:write') : false;
  const hasFilters = Boolean(query) || statusFilter !== 'all' || unreplied || view !== 'all';

  useEffect(() => {
    document.title = t('conversations.documentTitle', { app: t('common.appName') });
  }, [t]);

  const clearFilters = () => {
    setMultipleParams({
      [STATUS_PARAM]: null,
      [SORT_PARAM]: null,
      [UNREPLIED_PARAM]: null,
      [VIEW_PARAM]: null,
      [QUERY_PARAM]: null,
    });
  };

  const countLabel = t(conversations.length === 1 ? 'conversations.list.count_one' : 'conversations.list.count_other', {
    count: conversations.length,
  });

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-6 pb-20`}>
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[var(--color-text)] outline-none">
            <Icon name="MessageSquare" className="text-[var(--color-primary)]" size={24} />
            <span>{t('conversations.title')}</span>
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('conversations.subtitle')}</p>
        </div>
        {canCreateLead && (
          <LinkButton to={conversationNewPath()} variant="primary" size="md" className="w-full text-sm sm:w-auto">
            <Icon name="Plus" size={16} />
            <span>{t('conversations.new_lead')}</span>
          </LinkButton>
        )}
      </div>

      <div className="overflow-visible rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <ConversationFilters
          searchTerm={query}
          onSearchChange={setQuery}
          view={view}
          onViewChange={(value) => setParam(VIEW_PARAM, value === 'all' ? null : value)}
          statusFilter={statusFilter}
          onStatusFilterChange={(value) => setParam(STATUS_PARAM, value === 'all' ? null : value)}
          sort={sort}
          onSortChange={(value) => setParam(SORT_PARAM, value === 'newest' ? null : value)}
          unreplied={unreplied}
          onUnrepliedChange={(value) => setParam(UNREPLIED_PARAM, value ? ACTIVE_PARAM : null)}
          onClearFilters={() => {
            setMultipleParams({ [STATUS_PARAM]: null, [SORT_PARAM]: null, [UNREPLIED_PARAM]: null, [QUERY_PARAM]: null });
          }}
        />
        <p className="px-4 py-2 text-xs font-medium text-[var(--color-text-muted)]" aria-live="polite">
          {listQuery.isLoading ? t('common.loading') : countLabel}
        </p>
      </div>

      <ConversationList
        conversations={conversations}
        isLoading={listQuery.isLoading || isWaitingForUser}
        error={listQuery.error}
        onRetry={() => void listQuery.refetch()}
        getHref={(id) => `${conversationPath(id)}${search}`}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
        {...(canCreateLead ? { onNewLeadClick: () => navigate(conversationNewPath()) } : {})}
        hasNextPage={Boolean(listQuery.hasNextPage)}
        isFetchingNextPage={listQuery.isFetchingNextPage}
        onLoadMore={() => void listQuery.fetchNextPage()}
      />
    </div>
  );
};
