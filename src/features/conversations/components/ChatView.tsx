import React, { useRef, useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Phone, ChevronLeft, Info, MessageSquare } from 'lucide-react';
import { Badge, IconButton, Skeleton, ErrorState } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { MessageBubble } from './MessageBubble';
import { DaySeparator } from './DaySeparator';
import { HandoffBanner } from './HandoffBanner';
import { Composer } from './Composer';
import { Window24hNotice } from './Window24hNotice';
import type { ConversationViewModel, MessageViewModel } from '../api/mappers';
import { CHANNEL_LABEL } from '../api/conversations.constants';
import { isSameDay } from 'date-fns';

const CLOCK_TICK_MS = 60_000;
const BOTTOM_THRESHOLD_PX = 50;

interface ChatViewProps {
  conversation: ConversationViewModel;
  messages: MessageViewModel[];
  isLoadingMessages: boolean;
  messagesError: Error | null;
  onRetryMessages: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMoreMessages: () => void;
  onSendMessage: (text: string) => void;
  onTake: () => void;
  onRelease: () => void;
  onClose: () => void;
  onRetryMessage: (messageId: string) => void;
  isMutating: { taking: boolean; releasing: boolean; closing: boolean; sending: boolean };
  onBack?: () => void;
  onToggleContactPanel?: () => void;
  showContactPanel?: boolean;
}

export const ChatView: React.FC<ChatViewProps> = ({
  conversation,
  messages,
  isLoadingMessages,
  messagesError,
  onRetryMessages,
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
  const { user } = useRBAC();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const lastMessageId = messages.length > 0 ? messages[messages.length - 1]?.id : null;

  // Pasa el tiempo aunque no lleguen mensajes: así el aviso de la ventana aparece solo.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // Baja solo cuando llegan mensajes nuevos (no al cargar antiguos).
  useEffect(() => {
    if (shouldScrollToBottom && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lastMessageId, shouldScrollToBottom]);

  // Conserva la posición al cargar mensajes anteriores.
  const previousScrollHeight = useRef<number>(0);
  useEffect(() => {
    if (isFetchingNextPage && scrollRef.current) {
      previousScrollHeight.current = scrollRef.current.scrollHeight;
    } else if (!isFetchingNextPage && scrollRef.current && previousScrollHeight.current > 0) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight - previousScrollHeight.current;
      previousScrollHeight.current = 0;
    }
  }, [isFetchingNextPage]);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    setShouldScrollToBottom(scrollHeight - scrollTop - clientHeight < BOTTOM_THRESHOLD_PX);
  };

  const isAssignedToMe = conversation.status === 'agent_active' && conversation.assigneeId !== null && conversation.assigneeId === user?.id;
  // La ventana de 24 h la define el servidor; el reloj local solo decide cuándo mostrar el aviso.
  const isWindowExpired = conversation.whatsappWindowEndsAt !== null && conversation.whatsappWindowEndsAt.getTime() < now;

  return (
    <div className="flex-1 flex flex-col bg-[var(--color-surface-subtle)] h-full overflow-hidden relative">
      <div className="bg-[var(--color-surface)] border-b border-[var(--color-border)] p-3 sm:p-4 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <IconButton
              icon={<ChevronLeft size={20} aria-hidden="true" />}
              onClick={onBack}
              variant="ghost"
              className="lg:hidden -ml-2"
              aria-label={t('conversations.detail.backAria')}
            />
          )}
          <div aria-hidden="true" className="w-10 h-10 rounded-2xl bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] font-bold flex items-center justify-center uppercase shrink-0">
            {conversation.contactName.charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-[var(--color-text)] text-sm sm:text-base leading-none break-words">{conversation.contactName}</h2>
              <Badge variant="neutral" className="text-[11px] px-1.5 py-0">
                {t(CHANNEL_LABEL[conversation.channel])}
              </Badge>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] font-medium flex items-center gap-1 mt-1">
              <Phone size={10} aria-hidden="true" /> {conversation.contactPhone}
            </p>
          </div>
        </div>

        <IconButton
          icon={<Info size={20} aria-hidden="true" />}
          variant="ghost"
          onClick={onToggleContactPanel}
          aria-pressed={showContactPanel}
          aria-label={t('conversations.contact_info')}
        />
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

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 lg:p-6 flex flex-col"
        role="log"
        aria-live="polite"
        aria-label={t('conversations.messages.logLabel')}
      >
        {isLoadingMessages ? (
          <div role="status" aria-busy="true" className="space-y-3">
            <span className="sr-only">{t('conversations.loading_history')}</span>
            <Skeleton className="h-12 w-2/3 rounded-2xl" />
            <Skeleton className="h-12 w-1/2 rounded-2xl ml-auto" />
            <Skeleton className="h-12 w-3/5 rounded-2xl" />
          </div>
        ) : messagesError ? (
          <ErrorState error={messagesError} title={t('conversations.detail.messagesError')} onRetry={onRetryMessages} />
        ) : (
          <div className="mt-auto flex flex-col">
            {hasNextPage && (
              <div className="py-4 flex justify-center">
                <button
                  type="button"
                  onClick={onLoadMoreMessages}
                  disabled={isFetchingNextPage}
                  className="min-h-11 px-4 text-xs font-bold text-[var(--color-primary)] underline disabled:text-[var(--color-text-subtle)]"
                >
                  {isFetchingNextPage ? t('common.loading') : t('conversations.load_older')}
                </button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4 text-[var(--color-text-muted)]">
                <MessageSquare size={32} aria-hidden="true" />
                <p className="text-sm font-medium">{t('conversations.no_messages_history')}</p>
              </div>
            ) : (
              messages.map((msg, index) => {
                const previous = messages[index - 1];
                const showDateSeparator = !previous || !isSameDay(msg.createdAt, previous.createdAt);
                return (
                  <React.Fragment key={msg.id}>
                    {showDateSeparator && <DaySeparator date={msg.createdAt} />}
                    <MessageBubble message={msg} onRetry={() => onRetryMessage(msg.id)} />
                  </React.Fragment>
                );
              })
            )}
          </div>
        )}
      </div>

      {conversation.status !== 'closed' ? (
        isWindowExpired ? (
          <Window24hNotice />
        ) : (
          <Composer
            onSend={onSendMessage}
            disabled={!isAssignedToMe || isMutating.sending}
            placeholder={!isAssignedToMe ? t('conversations.take_to_reply') : undefined}
          />
        )
      ) : (
        <p className="p-6 text-center text-[var(--color-text-muted)] text-xs font-medium border-t border-[var(--color-border)]">
          {t('conversations.chat_closed_footer')}
        </p>
      )}
    </div>
  );
};
