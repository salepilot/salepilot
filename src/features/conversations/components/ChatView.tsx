import React, { useRef, useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Avatar, Badge, Button, ChatSurface, Skeleton, ErrorState, Icon } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useFeature, useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import type { components } from '@/shared/api';
import { ChatActionRail } from './ChatActionRail';
import { MessageBubble } from './MessageBubble';
import { DaySeparator } from './DaySeparator';
import { HandoffBanner } from './HandoffBanner';
import { Composer } from './Composer';
import { Window24hNotice } from './Window24hNotice';
import { ResponseDueBadge } from './ResponseDueBadge';
import { ContactOrdersPanel } from './ContactOrdersPanel';
import { ConversationOpportunityPanel } from './ConversationOpportunityPanel';
import { useContactOrders } from '../api/useContactOrders';
import type { OpportunityDto } from '../api/opportunity.constants';
import type { ConversationViewModel, MessageViewModel } from '../api/mappers';
import { CHANNEL_LABEL, CONVERSATION_STATUS_LABEL, CONVERSATION_STATUS_VARIANT } from '../api/conversations.constants';
import { PAYMENTS_IN_CHAT_FEATURE } from '../api/contactOrders.constants';
import { isSameDay } from 'date-fns';

const CLOCK_TICK_MS = 60_000;
const BOTTOM_THRESHOLD_PX = 50;
/** Retardo antes de anunciar mensajes: al abrir, el historial no debe leerse entero. */
const LIVE_REGION_DELAY_MS = 1200;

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
  /** Respuestas rápidas del bot (las lee la ruta de la aplicación; esta feature no importa de otra). */
  quickReplies?: readonly string[] | undefined;
  /** La lista con sus filtros: destino fijo de «Volver». */
  listHref: string;
  /** El título de la ficha recibe el foco al abrirla (lo gestiona la página). */
  headingRef?: React.Ref<HTMLHeadingElement> | undefined;
  /** Conversación anterior y siguiente de la lista filtrada; `undefined` si la conversación no consta en ella. */
  neighbors?: { previousHref: string | null; nextHref: string | null } | undefined;
  /** Detalle real del contacto: la cabecera no duplica su ficha en un panel. */
  contactHref: string;
  assignees?: components['schemas']['TeamMember'][] | undefined;
  assigneesError?: Error | null | undefined;
  isLoadingAssignees?: boolean | undefined;
  onRetryAssignees?: (() => void) | undefined;
  onAssign?: ((assigneeId: string | null) => void) | undefined;
  canManageAssignment?: boolean | undefined;
  isAssigning?: boolean | undefined;
  /** Abre el diálogo de devolución de llamada en un traspaso diferido. */
  onRequestCallback?: (() => void) | undefined;
  /** Oportunidad del pipeline de esta conversación (solo con la función `crm.pipeline`); `null` si no la hay. */
  opportunity?: OpportunityDto | null | undefined;
  /** Hay función `crm.pipeline` en el plan: la entrada del rail y la hoja se muestran. */
  showOpportunity?: boolean | undefined;
  isLoadingOpportunity?: boolean | undefined;
  opportunityError?: Error | null | undefined;
  onRetryOpportunity?: (() => void) | undefined;
}

export const ChatView: React.FC<ChatViewProps> = ({
  quickReplies,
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
  listHref,
  headingRef,
  neighbors,
  contactHref,
  assignees,
  assigneesError,
  isLoadingAssignees,
  onRetryAssignees,
  onAssign,
  canManageAssignment,
  isAssigning,
  onRequestCallback,
  opportunity,
  showOpportunity = false,
  isLoadingOpportunity = false,
  opportunityError = null,
  onRetryOpportunity,
}) => {
  const { t } = useTranslation();
  const { user, checkPermission } = useRBAC();
  const canSeeFullPii = checkPermission('see_full_pii').allowed;
  const canViewOrders = user?.role ? can(user.role, 'orders:read') : false;
  const canCharge = useFeature(PAYMENTS_IN_CHAT_FEATURE).allowed && Boolean(user?.role && can(user.role, 'orders:write'));
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isOpportunityOpen, setIsOpportunityOpen] = useState(false);
  const contactOrders = useContactOrders(conversation.contactId, canViewOrders);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [announceMessages, setAnnounceMessages] = useState(false);
  const lastMessageId = messages.length > 0 ? messages[messages.length - 1]?.id : null;

  // La lista se anuncia solo después de montar: el historial completo no debe leerse al abrir.
  useEffect(() => {
    const timer = setTimeout(() => setAnnounceMessages(true), LIVE_REGION_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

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
    <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] md:flex-row">
      <ChatActionRail
        listHref={listHref}
        previousHref={neighbors?.previousHref ?? null}
        nextHref={neighbors?.nextHref ?? null}
        showNeighbors={neighbors !== undefined}
        contactHref={contactHref}
        {...(canViewOrders ? { onOpenOrders: () => setIsOrdersOpen(true), ordersCount: contactOrders.data ? contactOrders.data.items.length : null } : {})}
        {...(showOpportunity ? { onOpenOpportunity: () => setIsOpportunityOpen(true) } : {})}
        canRelease={isAssignedToMe}
        canClose={isAssignedToMe}
        onRelease={onRelease}
        onClose={onClose}
        isReleasing={isMutating.releasing}
        isClosing={isMutating.closing}
      />

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--color-surface-subtle)]">
      <div className="z-20 flex min-w-0 items-center gap-3 bg-[var(--color-surface)] px-3 py-2 sm:px-4">
        <span aria-hidden="true" className="shrink-0">
          <Avatar name={conversation.contactName} size="lg" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h1 ref={headingRef} tabIndex={-1} className="break-words text-sm font-bold leading-tight text-[var(--color-text)] outline-none sm:text-base">{conversation.contactName}</h1>
            <Badge variant="neutral" size="sm">
              {t(CHANNEL_LABEL[conversation.channel])}
            </Badge>
            <Badge variant={CONVERSATION_STATUS_VARIANT[conversation.status]} size="sm">
              {t(CONVERSATION_STATUS_LABEL[conversation.status])}
            </Badge>
            <ResponseDueBadge dueAt={conversation.responseDueAt} />
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[var(--color-text-muted)]">
            <Icon name="Phone" size={12} />
            <MaskedValue value={conversation.contactPhone} type="phone" visible={canSeeFullPii} showToggle={false} revealable={canSeeFullPii} />
          </div>
        </div>
      </div>

      <HandoffBanner
        conversation={conversation}
        onTake={onTake}
        isTaking={isMutating.taking}
        assignees={assignees}
        assigneesError={assigneesError}
        isLoadingAssignees={isLoadingAssignees}
        onRetryAssignees={onRetryAssignees}
        onAssign={onAssign}
        canManageAssignment={canManageAssignment}
        isAssigning={isAssigning}
        onRequestCallback={onRequestCallback}
      />

      <ChatSurface
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto scroll-thin p-4 lg:p-6 flex flex-col"
        role="log"
        aria-live={announceMessages ? 'polite' : 'off'}
        aria-relevant="additions"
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onLoadMoreMessages}
                  isLoading={isFetchingNextPage}
                  className="text-xs"
                >
                  <Icon name="History" size={14} />
                  <span>{t('conversations.load_older')}</span>
                </Button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4 text-[var(--color-text-muted)]">
                <Icon name="MessageSquare" size={32} />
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
      </ChatSurface>

      {conversation.status !== 'closed' ? (
        isWindowExpired ? (
          <Window24hNotice />
        ) : (
          <Composer
            onSend={onSendMessage}
            disabled={!isAssignedToMe || isMutating.sending}
            placeholder={!isAssignedToMe ? t('conversations.take_to_reply') : undefined}
            {...(quickReplies ? { quickReplies } : {})}
          />
        )
      ) : (
        <p className="p-6 text-center text-[var(--color-text-muted)] text-xs font-medium">
          {t('conversations.chat_closed_footer')}
        </p>
      )}
      </div>

      {canViewOrders && (
        <ContactOrdersPanel
          isOpen={isOrdersOpen}
          onClose={() => setIsOrdersOpen(false)}
          contactId={conversation.contactId}
          contactName={conversation.contactName}
          conversationId={conversation.id}
          canCharge={canCharge}
          query={contactOrders}
        />
      )}

      {showOpportunity && (
        <ConversationOpportunityPanel
          isOpen={isOpportunityOpen}
          onClose={() => setIsOpportunityOpen(false)}
          contactName={conversation.contactName}
          opportunity={opportunity}
          isLoading={isLoadingOpportunity}
          error={opportunityError}
          onRetry={onRetryOpportunity ?? (() => undefined)}
        />
      )}
    </div>
  );
};
