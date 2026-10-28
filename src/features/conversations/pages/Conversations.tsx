import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { MessageSquareText } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { useUrlFilters } from '@/app/hooks/useUrlFilters';
import { useRealtimeSync } from '@/shared/realtime/hooks';
import { useMediaQuery } from '@/shared/hooks';
import { useRBAC } from '@/shared/entitlements';
import { getRequestId } from '@/shared/api/errors';
import { Sheet, Dialog, Button, ErrorState, useToast } from '@/shared/ui';
import { can } from '@/features/auth/model/permissions';
import { ConversationList, ChatView, ContactPanel, NewLeadModal } from '../components';
import { useConversationsList, useConversation, useConversationMessages } from '../api/useConversations';
import { useSendMessage, useTakeConversation, useReleaseConversation, useCloseConversation } from '../api/useConversationMutations';
import { useCreateLead } from '../api/useCreateLead';
import { parseStatusFilter } from '../api/queryKeys';
import { CONVERSATIONS_PATH, STATUS_PARAM, conversationPath } from '../api/conversations.constants';

const DESKTOP_QUERY = '(min-width: 1024px)';

export const Conversations = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const { t } = useTranslation();
  const { user } = useRBAC();
  const { showSuccess, showError } = useToast();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  useRealtimeSync();

  const { getParam, setParam, query, setQuery } = useUrlFilters();
  const statusFilter = parseStatusFilter(getParam(STATUS_PARAM));

  // El panel de contacto abierto por defecto solo en escritorio; en móvil se abre a pedido.
  const [desktopPanelOpen, setDesktopPanelOpen] = useState(true);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  const listQuery = useConversationsList({ status: statusFilter === 'all' ? undefined : statusFilter, q: query });
  const detailQuery = useConversation(id);
  const messagesQuery = useConversationMessages(id);

  const sendMessageMutation = useSendMessage(id ?? '');
  const takeMutation = useTakeConversation();
  const releaseMutation = useReleaseConversation();
  const closeMutation = useCloseConversation();
  const createLead = useCreateLead();

  const chatViewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (id) chatViewRef.current?.focus();
  }, [id]);

  const allConversations = useMemo(() => listQuery.data?.pages.flatMap((page) => page.items) ?? [], [listQuery.data]);
  // La primera página es la más reciente: se invierte el orden de páginas para leer de antiguo a nuevo.
  const allMessages = useMemo(() => [...(messagesQuery.data?.pages ?? [])].reverse().flatMap((page) => page.items), [messagesQuery.data]);

  const reportError = (error: unknown) => {
    const requestId = getRequestId(error);
    showError(requestId ? `${t('conversations.actions.error')} (${t('errors.requestId')}: ${requestId})` : t('conversations.actions.error'));
  };

  const handleTake = () => {
    if (id) takeMutation.mutate(id, { onError: reportError });
  };
  const handleRelease = () => {
    if (id) releaseMutation.mutate(id, { onError: reportError });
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

  const togglePanel = () => (isDesktop ? setDesktopPanelOpen((open) => !open) : setMobilePanelOpen((open) => !open));
  const panelOpen = isDesktop ? desktopPanelOpen : mobilePanelOpen;
  const canCreateLead = user?.role ? can(user.role, 'contacts:write') : false;
  const activeConversation = detailQuery.data;

  return (
    <div className="h-[calc(100dvh-8rem)] lg:h-[calc(100dvh-10rem)] flex flex-col lg:flex-row bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border)] overflow-hidden">
      <div className={`w-full lg:w-auto h-full ${id ? 'hidden lg:block' : 'block'}`}>
        <ConversationList
          conversations={allConversations}
          isLoading={listQuery.isLoading}
          error={listQuery.error}
          onRetry={() => void listQuery.refetch()}
          activeChatId={id ?? null}
          onSelectChat={(chatId) => navigate(`${conversationPath(chatId)}${search}`)}
          searchTerm={query}
          onSearchChange={setQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={(value) => setParam(STATUS_PARAM, value === 'all' ? null : value)}
          onNewLeadClick={() => setShowNewLeadModal(true)}
          canCreateLead={canCreateLead}
          hasNextPage={Boolean(listQuery.hasNextPage)}
          isFetchingNextPage={listQuery.isFetchingNextPage}
          onLoadMore={() => void listQuery.fetchNextPage()}
        />
      </div>

      <div ref={chatViewRef} tabIndex={-1} className={`flex-1 h-full flex flex-col outline-none ${!id ? 'hidden lg:flex' : 'flex'}`}>
        {id && activeConversation ? (
          <ChatView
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
            isMutating={{
              taking: takeMutation.isPending,
              releasing: releaseMutation.isPending,
              closing: closeMutation.isPending,
              sending: sendMessageMutation.isPending,
            }}
            onBack={() => navigate(`${CONVERSATIONS_PATH}${search}`)}
            onToggleContactPanel={togglePanel}
            showContactPanel={panelOpen}
          />
        ) : id && detailQuery.isLoading ? (
          <div role="status" aria-busy="true" className="flex-1 flex items-center justify-center text-sm text-[var(--color-text-muted)]">
            {t('common.loading')}
          </div>
        ) : id ? (
          <div className="flex-1 p-4">
            <ErrorState error={detailQuery.error} title={t('conversations.detail.loadError')} message={t('conversations.detail.loadErrorDesc')} onRetry={() => void detailQuery.refetch()} />
            <Button variant="outline" onClick={() => navigate(`${CONVERSATIONS_PATH}${search}`)}>
              {t('conversations.detail.back')}
            </Button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] gap-4 p-8 text-center">
            <MessageSquareText size={40} aria-hidden="true" />
            <div>
              <p className="text-[var(--color-text)] font-semibold text-lg">{t('conversations.select.title')}</p>
              <p className="text-sm max-w-xs mx-auto mt-1">{t('conversations.select.description')}</p>
            </div>
          </div>
        )}
      </div>

      {id && activeConversation && isDesktop && desktopPanelOpen && (
        <div className="h-full border-l border-[var(--color-border)]">
          <ContactPanel conversation={activeConversation} />
        </div>
      )}

      {id && activeConversation && !isDesktop && (
        <Sheet isOpen={mobilePanelOpen} onClose={() => setMobilePanelOpen(false)} title={t('conversations.contactPanel.title')} position="right">
          <ContactPanel conversation={activeConversation} />
        </Sheet>
      )}

      <Dialog isOpen={showCloseConfirm} onClose={() => setShowCloseConfirm(false)} maxWidth="sm" title={t('conversations.actions.closeTitle')} description={t('conversations.confirm_close')}>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setShowCloseConfirm(false)}>
            {t('conversations.actions.closeCancel')}
          </Button>
          <Button variant="danger" onClick={confirmClose}>
            {t('conversations.actions.closeConfirm')}
          </Button>
        </div>
      </Dialog>

      {showNewLeadModal && <NewLeadModal isOpen onClose={() => setShowNewLeadModal(false)} onCreate={handleCreateLead} />}
    </div>
  );
};
