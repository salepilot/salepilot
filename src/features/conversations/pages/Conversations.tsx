import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES, XL_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { QUERY_PARAM } from '@/app/hooks/useUrlFilters';
import { useRealtimeSync } from '@/shared/realtime/hooks';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { useGridDensity, useMediaQuery } from '@/shared/hooks';
import { Icon, LinkButton, ViewModeToggle } from '@/shared/ui';
import { ConversationFilters, ConversationList } from '../components';
import { useConversationFilters } from '../hooks';
import {
  ACTIVE_PARAM,
  LAYOUT_PARAM,
  SORT_PARAM,
  STATUS_PARAM,
  UNREPLIED_PARAM,
  VIEW_PARAM,
  conversationNewPath,
  conversationPath,
  type ConversationLayout,
} from '../api/conversations.constants';

/** Maestro de la bandeja: la lista con sus filtros. Cada fila abre la ficha en `/conversations/:id`. */
export const Conversations: React.FC = () => {
  const { t } = useTranslation();
  const { search } = useLocation();
  const navigate = useNavigate();
  const { user } = useRBAC();
  useRealtimeSync();

  const { setParam, setMultipleParams, query, setQuery, statusFilter, view, sort, unreplied, layout, rememberLayout, listQuery, conversations, isWaitingForUser } =
    useConversationFilters();
  const canCreateLead = user?.role ? can(user.role, 'contacts:write') : false;
  const hasFilters = Boolean(query) || statusFilter !== 'all' || unreplied || view !== 'all';
  const isTableAvailable = useMediaQuery(XL_MEDIA_QUERY);
  const density = useGridDensity('conversations');
  /** La tabla solo se muestra cuando cabe; si no, mandan las tarjetas. */
  const listLayout: ConversationLayout = isTableAvailable ? layout : 'cards';

  const setLayout = (next: ConversationLayout) => {
    rememberLayout(next);
    setParam(LAYOUT_PARAM, next === 'table' ? null : next);
  };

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
        hasActiveFilters={hasFilters}
        onClearFilters={clearFilters}
      />

      <div className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
        <span className="px-2 text-xs font-medium text-[var(--color-text-muted)]" aria-live="polite">
          {listQuery.isLoading ? t('common.loading') : countLabel}
        </span>

        <ViewModeToggle
          mode={listLayout}
          onModeChange={setLayout}
          tableAvailable={isTableAvailable}
          density={density}
        />
      </div>

      <ConversationList
        conversations={conversations}
        viewMode={listLayout}
        density={density}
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
