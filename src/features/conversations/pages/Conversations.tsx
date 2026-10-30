import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { useBackNavigation } from '@/shared/navigation';
import { useUrlFilters } from '@/app/hooks/useUrlFilters';
import { useRealtimeSync } from '@/shared/realtime/hooks';
import { useMediaQuery, usePersistentSelection } from '@/shared/hooks';
import { useRBAC } from '@/shared/entitlements';
import { withRequestId } from '@/shared/api/errors';
import { Sheet, Dialog, Button, ErrorState, useToast, Icon } from '@/shared/ui';
import { WIDE_DESKTOP_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { can } from '@/shared/permissions';
import { ConversationDetailSkeleton, ConversationList, ChatView, ContactPanel, NewLeadModal } from '../components';
import { useConversationsList, useConversation, useConversationMessages } from '../api/useConversations';
import { useSendMessage, useTakeConversation, useReleaseConversation, useCloseConversation } from '../api/useConversationMutations';
import { useCreateLead } from '../api/useCreateLead';
import { parseConversationSort, parseStatusFilter } from '../api/queryKeys';
import {
  CONVERSATIONS_PATH,
  SORT_PARAM,
  STATUS_PARAM,
  UNREPLIED_PARAM,
  VIEW_PARAM,
  conversationPath,
  parseConversationView,
  ACTIVE_PARAM,
  UNASSIGNED_ASSIGNEE,
} from '../api/conversations.constants';
import { useAssignConversation, useConversationAssignees } from '../api/useConversationMutations';

const CONTACT_PANEL_STATES = ['open', 'closed'] as const;
const DESKTOP_CONTACT_PANEL_STORAGE_KEY = 'salepilot.ui.conversations.contact-panel.desktop';
const MOBILE_CONTACT_PANEL_STORAGE_KEY = 'salepilot.ui.conversations.contact-panel.mobile';

export const Conversations = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { goBack } = useBackNavigation();
  const { search } = useLocation();
  const { t } = useTranslation();
  const { user } = useRBAC();
  const { showSuccess, showError } = useToast();
  // La ficha inline necesita más holgura: por debajo de 2xl pasa a hoja lateral.
  const isWideDesktop = useMediaQuery(WIDE_DESKTOP_MEDIA_QUERY);

  useRealtimeSync();

  const { getParam, setParam, setMultipleParams, query, setQuery } = useUrlFilters();
  const statusFilter = parseStatusFilter(getParam(STATUS_PARAM));
  const view = parseConversationView(getParam(VIEW_PARAM));
  const sort = parseConversationSort(getParam(SORT_PARAM));
  const unreplied = getParam(UNREPLIED_PARAM) === 'true';
  const canManageAssignment = user?.role ? can(user.role, 'team:manage') : false;

  const [desktopPanelState, setDesktopPanelState] = usePersistentSelection(
    DESKTOP_CONTACT_PANEL_STORAGE_KEY,
    CONTACT_PANEL_STATES,
    'open',
  );
  const [mobilePanelState, setMobilePanelState] = usePersistentSelection(
    MOBILE_CONTACT_PANEL_STORAGE_KEY,
    CONTACT_PANEL_STATES,
    'closed',
  );
  const desktopPanelOpen = desktopPanelState === 'open';
  const mobilePanelOpen = mobilePanelState === 'open';
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  const listQuery = useConversationsList(
    {
      status: statusFilter === 'all' ? undefined : statusFilter,
      assignee: view === 'mine' ? user?.id : view === 'unassigned' ? UNASSIGNED_ASSIGNEE : undefined,
      sort,
      unreplied,
      q: query,
    },
    view !== 'mine' || Boolean(user?.id),
  );
  const detailQuery = useConversation(id);
  const messagesQuery = useConversationMessages(id);
  const assigneesQuery = useConversationAssignees(canManageAssignment);

  const sendMessageMutation = useSendMessage(id ?? '');
  const takeMutation = useTakeConversation();
  const releaseMutation = useReleaseConversation();
  const closeMutation = useCloseConversation();
  const assignMutation = useAssignConversation();
  const createLead = useCreateLead();

  const chatViewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (id) chatViewRef.current?.focus();
  }, [id]);

  const allConversations = useMemo(() => listQuery.data?.pages.flatMap((page) => page.items) ?? [], [listQuery.data]);
  // La primera página es la más reciente: se invierte el orden de páginas para leer de antiguo a nuevo.
  const allMessages = useMemo(() => [...(messagesQuery.data?.pages ?? [])].reverse().flatMap((page) => page.items), [messagesQuery.data]);

  const reportError = (error: unknown) => {
    showError(withRequestId(t('conversations.actions.error'), error, t('errors.requestId')));
  };

  const handleTake = () => {
    if (id) takeMutation.mutate(id, { onError: reportError });
  };
  const handleRelease = () => {
    if (id) releaseMutation.mutate(id, { onError: reportError });
  };
  const handleAssign = (assigneeId: string | null) => {
    if (!id) return;
    assignMutation.mutate(
      { id, assigneeId },
      {
        onSuccess: () => showSuccess(t('conversations.assignment.saved')),
        onError: reportError,
      },
    );
  };
  const confirmClose = () => {
    if (!id) return;
    setShowCloseConfirm(false);
    closeMutation.mutate(id, { onError: reportError });
  };

  const handleCreateLead = async (input: Parameters<typeof createLead.mutateAsync>[0]) => {
    const contact = await createLead.mutateAsync(input);
    showSuccess(t('conversations.newLead.saved'));
    // Si el contacto ya escribió, su conversación aparece al buscar por teléfono.
    setQuery(contact.phone);
  };

  const togglePanel = () => {
    if (isWideDesktop) setDesktopPanelState(desktopPanelOpen ? 'closed' : 'open');
    else setMobilePanelState(mobilePanelOpen ? 'closed' : 'open');
  };
  const panelOpen = isWideDesktop ? desktopPanelOpen : mobilePanelOpen;
  const canCreateLead = user?.role ? can(user.role, 'contacts:write') : false;
  const activeConversation = detailQuery.data;

  return (
    <div className="flex h-[calc(100dvh-16rem)] w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] lg:h-[calc(100dvh-10rem)] lg:flex-row">
      <div className={`h-full w-full min-w-0 lg:w-auto lg:shrink-0 ${id ? 'hidden lg:block' : 'block'}`}>
        <ConversationList
          conversations={allConversations}
          isLoading={listQuery.isLoading || (view === 'mine' && !user?.id)}
          error={listQuery.error}
          onRetry={() => void listQuery.refetch()}
          activeChatId={id ?? null}
          onSelectChat={(chatId) => navigate(`${conversationPath(chatId)}${search}`)}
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
          onClearFilters={() => setMultipleParams({
            [STATUS_PARAM]: null,
            [SORT_PARAM]: null,
            [UNREPLIED_PARAM]: null,
          })}
          onNewLeadClick={() => setShowNewLeadModal(true)}
          canCreateLead={canCreateLead}
          hasNextPage={Boolean(listQuery.hasNextPage)}
          isFetchingNextPage={listQuery.isFetchingNextPage}
          onLoadMore={() => void listQuery.fetchNextPage()}
        />
      </div>

      <div ref={chatViewRef} tabIndex={-1} className={`flex h-full min-w-0 flex-1 flex-col overflow-hidden outline-none ${!id ? 'hidden lg:flex' : 'flex'}`}>
        {id && activeConversation ? (
          <ChatView
            key={activeConversation.id}
            conversation={activeConversation}
            messages={allMessages}
            isLoadingMessages={messagesQuery.isLoading}
            messagesError={messagesQuery.error}
            onRetryMessages={() => void messagesQuery.refetch()}
            hasNextPage={Boolean(messagesQuery.hasNextPage)}
            isFetchingNextPage={messagesQuery.isFetchingNextPage}
            onLoadMoreMessages={() => void messagesQuery.fetchNextPage()}
            onSendMessage={(text) => sendMessageMutation.mutate({ text })}
            onRetryMessage={(messageId) => {
              const failed = allMessages.find((message) => message.id === messageId);
              if (failed) sendMessageMutation.mutate({ text: failed.text, retryOf: failed.id });
            }}
            onTake={handleTake}
            onRelease={handleRelease}
            onClose={() => setShowCloseConfirm(true)}
            assignees={assigneesQuery.data}
            assigneesError={assigneesQuery.error}
            isLoadingAssignees={assigneesQuery.isLoading}
            onRetryAssignees={() => void assigneesQuery.refetch()}
            onAssign={handleAssign}
            canManageAssignment={canManageAssignment}
            isAssigning={assignMutation.isPending}
            isMutating={{
              taking: takeMutation.isPending,
              releasing: releaseMutation.isPending,
              closing: closeMutation.isPending,
              sending: sendMessageMutation.isPending,
            }}
            onBack={() => goBack(`${CONVERSATIONS_PATH}${search}`)}
            onToggleContactPanel={togglePanel}
            showContactPanel={panelOpen}
            compactBanner={isWideDesktop && desktopPanelOpen}
          />
        ) : id && detailQuery.isLoading ? (
          <ConversationDetailSkeleton showContactPanel={isWideDesktop && desktopPanelOpen} />
        ) : id ? (
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <ErrorState error={detailQuery.error} title={t('conversations.detail.loadError')} message={t('conversations.detail.loadErrorDesc')} onRetry={() => void detailQuery.refetch()} />
            <Button variant="outline" onClick={() => goBack(`${CONVERSATIONS_PATH}${search}`)}>
              <Icon name="ArrowLeft" size={16} />
              <span>{t('conversations.detail.back')}</span>
            </Button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] gap-4 p-8 text-center">
            <Icon name="MessageSquareText" size={40} />
            <div>
              <h2 className="text-[var(--color-text)] font-semibold text-lg">{t('conversations.select.title')}</h2>
              <p className="text-sm max-w-xs mx-auto mt-1">{t('conversations.select.description')}</p>
            </div>
          </div>
        )}
      </div>

      {id && activeConversation && isWideDesktop && desktopPanelOpen && (
        <div className="h-full border-l border-[var(--color-border)]">
          <ContactPanel conversation={activeConversation} />
        </div>
      )}

      {id && activeConversation && !isWideDesktop && (
        <Sheet isOpen={mobilePanelOpen} onClose={() => setMobilePanelState('closed')} title={t('conversations.contactPanel.title')} position="right">
          <ContactPanel conversation={activeConversation} />
        </Sheet>
      )}

      <Dialog isOpen={showCloseConfirm} onClose={() => setShowCloseConfirm(false)} maxWidth="sm" title={t('conversations.actions.closeTitle')} description={t('conversations.confirm_close')}>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setShowCloseConfirm(false)}>
            <Icon name="X" size={14} />
            <span>{t('conversations.actions.closeCancel')}</span>
          </Button>
          <Button variant="danger" onClick={confirmClose}>
            <Icon name="CircleCheck" size={14} />
            <span>{t('conversations.actions.closeConfirm')}</span>
          </Button>
        </div>
      </Dialog>

      {showNewLeadModal && <NewLeadModal isOpen onClose={() => setShowNewLeadModal(false)} onCreate={handleCreateLead} />}
    </div>
  );
};
