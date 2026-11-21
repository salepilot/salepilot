import { useEffect, useMemo } from 'react';
import { useUrlFilters } from '@/app/hooks/useUrlFilters';
import { useRBAC } from '@/shared/entitlements';
import { useListViewMode } from '@/shared/hooks';
import { useConversationsList } from '../api/useConversations';
import { parseConversationSort, parseStatusFilter } from '../api/queryKeys';
import {
  CONTACT_FILTER_MAX_PAGES,
  CONTACT_PARAM,
  LAYOUT_PARAM,
  SORT_PARAM,
  STATUS_PARAM,
  UNASSIGNED_ASSIGNEE,
  UNREPLIED_PARAM,
  VIEW_PARAM,
  parseConversationView,
} from '../api/conversations.constants';

/**
 * Filtros de la bandeja leídos de la dirección y la consulta de la lista con ellos. La lista y la
 * ficha comparten este hook: así «anterior» y «siguiente» recorren exactamente lo que se filtró.
 */
export const useConversationFilters = (enabled = true) => {
  const { user } = useRBAC();
  const urlFilters = useUrlFilters();
  const { getParam, query } = urlFilters;
  const statusFilter = parseStatusFilter(getParam(STATUS_PARAM));
  const view = parseConversationView(getParam(VIEW_PARAM));
  const sort = parseConversationSort(getParam(SORT_PARAM));
  const unreplied = getParam(UNREPLIED_PARAM) === 'true';
  /** Id opaco del contacto (viene de «Ir al chat»); nunca se guarda teléfono ni nombre en la dirección. */
  const contactId = getParam(CONTACT_PARAM);
  const [layout, rememberLayout] = useListViewMode('conversations', getParam(LAYOUT_PARAM));

  const listQuery = useConversationsList(
    {
      status: statusFilter === 'all' ? undefined : statusFilter,
      assignee: view === 'mine' ? user?.id : view === 'unassigned' ? UNASSIGNED_ASSIGNEE : undefined,
      sort,
      unreplied,
      q: query,
    },
    enabled && (view !== 'mine' || Boolean(user?.id)),
  );
  const loadedPages = listQuery.data?.pages.length ?? 0;
  const conversations = useMemo(() => {
    const all = listQuery.data?.pages.flatMap((page) => page.items) ?? [];
    return contactId ? all.filter((conversation) => conversation.contactId === contactId) : all;
  }, [listQuery.data, contactId]);

  // El contrato aún no filtra por contacto en el servidor: se recorren las páginas hasta el tope.
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = listQuery;
  useEffect(() => {
    if (contactId && hasNextPage && !isFetchingNextPage && loadedPages < CONTACT_FILTER_MAX_PAGES) void fetchNextPage();
  }, [contactId, hasNextPage, isFetchingNextPage, loadedPages, fetchNextPage]);
  const isSearchingContact = Boolean(contactId) && Boolean(hasNextPage) && loadedPages < CONTACT_FILTER_MAX_PAGES;

  return { ...urlFilters, statusFilter, view, sort, unreplied, contactId, layout, rememberLayout, listQuery, conversations, isSearchingContact, isWaitingForUser: view === 'mine' && !user?.id };
};
