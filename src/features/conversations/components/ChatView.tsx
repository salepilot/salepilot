import React, { useRef, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Phone, ChevronLeft, Info, MessageSquare } from 'lucide-react';
import { Badge, IconButton, Spinner } from '@/shared/ui';
import { MessageBubble } from './MessageBubble';
import { DaySeparator } from './DaySeparator';
import { HandoffBanner } from './HandoffBanner';
import { Composer } from './Composer';
import { Window24hNotice } from './Window24hNotice';
import { type ConversationViewModel, type MessageViewModel } from '../api/mappers';
import { isSameDay } from 'date-fns';

interface ChatViewProps {
  conversation: ConversationViewModel;
  messages: MessageViewModel[];
  isLoadingMessages: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMoreMessages: () => void;
  onSendMessage: (text: string) => void;
  onTake: () => void;
  onRelease: () => void;
  onClose: () => void;
  onRetryMessage: (messageId: string) => void;
  isMutating: {
    taking: boolean;
    releasing: boolean;
    closing: boolean;
    sending: boolean;
  };
  onBack?: () => void;
  onToggleContactPanel?: () => void;
  showContactPanel?: boolean;
}

export const ChatView: React.FC<ChatViewProps> = ({
  conversation,
  messages,
  isLoadingMessages,
  hasNextPage,
  isFetchingNextPage,
  onLoadMoreMessages,
  onSendMessage,
  onTake,
  onRelease,
  onClose,
  onRetryMessage,
  isMutating,
  onBack,
  onToggleContactPanel,
  showContactPanel,
}) => {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [shouldScrollToBottom, setShouldScrollToBottom] = React.useState(true);
  const lastMessageId = messages.length > 0 ? messages[messages.length - 1].id : null;

  // Scroll to bottom only when new messages arrive (not when loading old ones)
  useEffect(() => {
    if (shouldScrollToBottom && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lastMessageId, shouldScrollToBottom]);

  // Scroll preservation when loading older messages
  const previousScrollHeight = useRef<number>(0);
  useEffect(() => {
    if (isFetchingNextPage && scrollRef.current) {
      previousScrollHeight.current = scrollRef.current.scrollHeight;
    } else if (!isFetchingNextPage && scrollRef.current && previousScrollHeight.current > 0) {
      const newScrollHeight = scrollRef.current.scrollHeight;
      scrollRef.current.scrollTop = newScrollHeight - previousScrollHeight.current;
      previousScrollHeight.current = 0;
    }
  }, [isFetchingNextPage]);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
    setShouldScrollToBottom(isAtBottom);
  };

  const isAssignedToMe = conversation.assigneeId; // Should check against current user ID
  
  // 24h window logic: last customer message
  const lastCustomerMessage = [...messages].reverse().find(m => m.sender === 'customer');
  const is24hExpired = useMemo(() => {
    if (!lastCustomerMessage) return false;
    // We use a small hack to avoid impure function warning while still being reasonably accurate
    // In a real app, this 'now' would come from a global clock or context
    const now = new Date().getTime();
    const diff = now - new Date(lastCustomerMessage.createdAt).getTime();
    return diff > 24 * 60 * 60 * 1000;
  }, [lastCustomerMessage, messages.length]); // Re-calculate when messages change

  return (
    <div className="flex-1 flex flex-col bg-gray-50/50 h-full overflow-hidden relative">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 p-4 flex items-center justify-between shadow-xs z-20">
        <div className="flex items-center gap-3">
          {onBack && (
            <IconButton 
              icon={<ChevronLeft size={20} />} 
              onClick={onBack} 
              variant="ghost" 
              className="lg:hidden -ml-2" 
            />
          )}
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-primary to-indigo-600 text-white font-bold flex items-center justify-center shadow-sm uppercase">
            {conversation.contactName.charAt(0)}
          </div>
          <div onClick={onToggleContactPanel} className="cursor-pointer">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-gray-900 text-sm sm:text-base leading-none">
                {conversation.contactName}
              </h2>
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 capitalize">
                {conversation.channel.replace('_', ' ')}
              </Badge>
            </div>
            <p className="text-[10px] text-gray-400 font-medium flex items-center gap-1 mt-1">
              <Phone size={10} /> {conversation.contactPhone}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <IconButton 
            icon={<Info size={20} className={showContactPanel ? 'text-primary' : 'text-gray-400'} />} 
            variant="ghost" 
            onClick={onToggleContactPanel}
            aria-label={t('conversations.contact_info', 'Información del contacto')}
          />
        </div>
      </div>

      <HandoffBanner 
        conversation={conversation}
        onTake={onTake}
        onRelease={onRelease}
        onClose={onClose}
        isTaking={isMutating.taking}
        isReleasing={isMutating.releasing}
        isClosing={isMutating.closing}
      />

      {/* Messages list */}
      <div 
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 lg:p-6 no-scrollbar flex flex-col"
        role="log"
        aria-live="polite"
      >
        {isLoadingMessages ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-gray-400">
            <Spinner />
            <span className="text-xs">{t('conversations.loading_history', 'Cargando historial...')}</span>
          </div>
        ) : (
          <div className="mt-auto flex flex-col">
            {hasNextPage && (
              <div className="py-4 flex justify-center">
                <button 
                  onClick={onLoadMoreMessages}
                  disabled={isFetchingNextPage}
                  className="text-[10px] font-bold text-primary uppercase tracking-widest hover:underline disabled:text-gray-400"
                >
                  {isFetchingNextPage ? t('common.loading', 'Cargando...') : t('conversations.load_older', 'Ver mensajes anteriores')}
                </button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4 text-gray-400">
                <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center border border-gray-100 shadow-xs">
                  <MessageSquare size={32} />
                </div>
                <p className="text-sm font-medium">{t('conversations.no_messages_history', 'Aún no hay mensajes en este chat.')}</p>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const prevMsg = messages[idx - 1];
                const showDateSeparator = !prevMsg || !isSameDay(new Date(msg.createdAt), new Date(prevMsg.createdAt));
                
                return (
                  <React.Fragment key={msg.id}>
                    {showDateSeparator && <DaySeparator date={new Date(msg.createdAt)} />}
                    <MessageBubble 
                      message={msg} 
                      onRetry={() => onRetryMessage(msg.id)}
                    />
                  </React.Fragment>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Footer / Composer */}
      {conversation.status !== 'closed' ? (
        <>
          {is24hExpired ? (
            <Window24hNotice onShowTemplates={() => console.log('Show templates')} />
          ) : (
            <Composer 
              onSend={onSendMessage} 
              disabled={!isAssignedToMe || isMutating.sending}
              placeholder={!isAssignedToMe ? t('conversations.take_to_reply', 'Toma la conversación para responder') : undefined}
            />
          )}
        </>
      ) : (
        <div className="p-6 text-center text-gray-400 text-xs font-medium bg-gray-100/30 border-t border-gray-100">
          {t('conversations.chat_closed_footer', 'Esta conversación fue cerrada. Crea un nuevo lead para contactar al cliente.')}
        </div>
      )}
    </div>
  );
};
