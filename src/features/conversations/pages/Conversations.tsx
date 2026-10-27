import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { useUrlFilters } from '@/app/hooks/useUrlFilters';
import { useRealtimeSync } from '@/shared/realtime/hooks';
import { Sheet } from '@/shared/ui';
import {
  ConversationList,
  ChatView,
  ContactPanel,
  NewLeadModal,
} from '../components';
import {
  useConversationsList,
  useConversation,
  useConversationMessages,
} from '../api/useConversations';
import {
  useSendMessage,
  useTakeConversation,
  useReleaseConversation,
  useCloseConversation,
} from '../api/useConversationMutations';
import { type ConversationStatusFilter } from '../api/queryKeys';

export const Conversations = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  
  // Real-time synchronization
  useRealtimeSync();

  // URL Filters for search and status
  const { getParam, setParam, query, setQuery } = useUrlFilters();
  const statusFilter = (getParam('status') as ConversationStatusFilter) || 'all';

  // State for secondary UI elements
  const [showContactPanel, setShowContactPanel] = useState(true);
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);

  // Data fetching
  const {
    data: conversationsData,
    isLoading: isLoadingList,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useConversationsList({
    status: statusFilter === 'all' ? undefined : statusFilter,
    q: query,
  });

  const { data: activeConversation } = useConversation(id);
  const { 
    data: messagesData, 
    isLoading: isLoadingMessages,
    hasNextPage: hasNextPageMessages,
    isFetchingNextPage: isFetchingNextPageMessages,
    fetchNextPage: fetchNextPageMessages,
  } = useConversationMessages(id);

  // Mutations
  const sendMessageMutation = useSendMessage(id || '');
  const takeMutation = useTakeConversation();
  const releaseMutation = useReleaseConversation();
  const closeMutation = useCloseConversation();

  // Focus management
  const chatViewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (id && chatViewRef.current) {
      chatViewRef.current.focus();
    }
  }, [id]);

  // Flattened conversations for the list
  const allConversations = useMemo(() => 
    conversationsData?.pages.flatMap(page => page.items) || [], 
    [conversationsData]
  );

  const allMessages = useMemo(() => 
    messagesData?.pages.flatMap(page => page.items) || [], 
    [messagesData]
  );

  // Handlers
  const handleSelectChat = (chatId: string) => {
    navigate(`/conversations/${chatId}${window.location.search}`);
  };

  const handleSendMessage = (text: string) => {
    if (!id) return;
    sendMessageMutation.mutate(text);
  };

  const handleRetryMessage = (messageId: string) => {
    const msg = allMessages.find(m => m.id === messageId);
    if (msg && id) {
      sendMessageMutation.mutate(msg.text);
    }
  };

  const handleTake = () => {
    if (!id) return;
    takeMutation.mutate(id);
  };

  const handleRelease = () => {
    if (!id) return;
    releaseMutation.mutate(id);
  };

  const handleClose = () => {
    if (!id) return;
    if (window.confirm(t('conversations.confirm_close', '¿Estás seguro de que deseas cerrar esta conversación?'))) {
      closeMutation.mutate(id);
    }
  };

  return (
    <div className="h-[calc(100vh-8rem)] lg:h-[calc(100vh-10rem)] flex flex-col lg:flex-row bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
      {/* 1. Conversations List (Left Panel) */}
      <div className={`w-full lg:w-auto h-full ${id ? 'hidden lg:block' : 'block'}`}>
        <ConversationList
          conversations={allConversations}
          isLoading={isLoadingList}
          activeChatId={id || null}
          onSelectChat={handleSelectChat}
          searchTerm={query}
          onSearchChange={setQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={(val) => setParam('status', val === 'all' ? null : val)}
          onNewLeadClick={() => setShowNewLeadModal(true)}
          hasNextPage={!!hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={fetchNextPage}
        />
      </div>

      {/* 2. Chat View (Central Panel) */}
      <div 
        ref={chatViewRef}
        tabIndex={-1}
        className={`flex-1 h-full flex flex-col focus:outline-hidden ${!id ? 'hidden lg:flex' : 'flex'}`}
      >
        {id && activeConversation ? (
          <ChatView
            conversation={activeConversation}
            messages={allMessages}
            isLoadingMessages={isLoadingMessages}
            hasNextPage={!!hasNextPageMessages}
            isFetchingNextPage={isFetchingNextPageMessages}
            onLoadMoreMessages={fetchNextPageMessages}
            onSendMessage={handleSendMessage}
            onTake={handleTake}
            onRelease={handleRelease}
            onClose={handleClose}
            onRetryMessage={handleRetryMessage}
            isMutating={{
              taking: takeMutation.isPending,
              releasing: releaseMutation.isPending,
              closing: closeMutation.isPending,
              sending: sendMessageMutation.isPending,
            }}
            onBack={() => navigate(`/conversations${window.location.search}`)}
            onToggleContactPanel={() => setShowContactPanel(!showContactPanel)}
            showContactPanel={showContactPanel}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 text-gray-400 gap-4 p-8 text-center">
            <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center border border-gray-100 shadow-sm text-gray-200">
              <MessageSquareText size={40} />
            </div>
            <div>
              <p className="text-gray-900 font-semibold text-lg">{t('conversations.select.title', 'Tu bandeja de entrada')}</p>
              <p className="text-sm max-w-xs mx-auto mt-1">
                {t('conversations.select.description', 'Selecciona un chat de la lista para empezar a atender clientes en tiempo real.')}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 3. Contact Panel (Right Panel - Desktop) */}
      {id && activeConversation && showContactPanel && (
        <div className="hidden lg:block h-full border-l border-gray-100">
          <ContactPanel conversation={activeConversation} />
        </div>
      )}

      {/* 3b. Contact Panel (Mobile - Sheet) */}
      {id && activeConversation && (
        <Sheet
          isOpen={showContactPanel}
          onClose={() => setShowContactPanel(false)}
          title={t('contacts.detail.title', 'Detalle del Contacto')}
          position="right"
        >
          <div className="h-full -mx-5 -my-5">
            <ContactPanel conversation={activeConversation} />
          </div>
        </Sheet>
      )}

      {/* Modals */}
      <NewLeadModal
        isOpen={showNewLeadModal}
        onClose={() => setShowNewLeadModal(false)}
        form={{ name: '', phone: '', channel: 'WhatsApp', notes: '' }}
        onFormChange={() => {}} // Integration with real API needed
        onSubmit={(e) => e.preventDefault()} // Integration with real API needed
        error={null}
      />
    </div>
  );
};

// Internal icon for empty state
const MessageSquareText = ({ size }: { size: number }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    <path d="M13 8H7"/>
    <path d="M17 12H7"/>
  </svg>
);
