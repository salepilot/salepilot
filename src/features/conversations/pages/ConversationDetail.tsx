import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useFeature, useRBAC } from '@/shared/entitlements';
import { ApiError, withRequestId } from '@/shared/api';
import { Dialog, Button, DetailHeader, ErrorState, useToast, Icon } from '@/shared/ui';
import { can } from '@/shared/permissions';
import { CallbackRequestDialog, ConversationDetailSkeleton, ChatView } from '../components';
import { useConversationFilters } from '../hooks';
import { useFitViewportHeight } from '@/shared/hooks';
import { useConversation, useConversationMessages } from '../api/useConversations';
import { useConversationOpportunity } from '../api/useConversationOpportunity';
import { PIPELINE_FEATURE } from '../api/opportunity.constants';
import {
  useAssignConversation,
  useCloseConversation,
  useConversationAssignees,
  useReleaseConversation,
  useSendMessage,
  useTakeConversation,
} from '../api/useConversationMutations';
import { CONVERSATIONS_PATH, contactPath, conversationPath } from '../api/conversations.constants';

const HTTP_NOT_FOUND = 404;
const HTTP_FORBIDDEN = 403;

/** Ficha de la conversación como página propia (Page-level Master-Detail): `/conversations/:id`. */
export interface ConversationDetailProps {
  /** Respuestas rápidas del bot: las provee la ruta (la feature de conversaciones no importa de la del bot). */
  quickReplies?: readonly string[];
}

export const ConversationDetail: React.FC<ConversationDetailProps> = ({ quickReplies }) => {
  const { id } = useParams<{ id: string }>();
  const { search } = useLocation();
  const { t } = useTranslation();
  const { user } = useRBAC();
  const { showSuccess, showError } = useToast();


  const { listQuery, conversations } = useConversationFilters();
  const canManageAssignment = user?.role ? can(user.role, 'team:manage') : false;

  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [showCallbackDialog, setShowCallbackDialog] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useFitViewportHeight(pageRef);

  const detailQuery = useConversation(id);
  const messagesQuery = useConversationMessages(id);
  const opportunityQuery = useConversationOpportunity(id);
  const opportunityEnabled = useFeature(PIPELINE_FEATURE).allowed;
  // El selector de asignación no existe en una conversación cerrada: se espera al detalle y no se piden asesores en vano.
  const assigneesQuery = useConversationAssignees(
    canManageAssignment && detailQuery.data !== undefined && detailQuery.data.status !== 'closed',
  );

  const sendMessageMutation = useSendMessage(id ?? '');
  const takeMutation = useTakeConversation();
  const releaseMutation = useReleaseConversation();
  const closeMutation = useCloseConversation();
  const assignMutation = useAssignConversation();

  const conversation = detailQuery.data;
  const conversationId = conversation?.id;
  const allMessages = useMemo(
    // La primera página es la más reciente: se invierte el orden de páginas para leer de antiguo a nuevo.
    () => [...(messagesQuery.data?.pages ?? [])].reverse().flatMap((page) => page.items),
    [messagesQuery.data],
  );

  // Anterior y siguiente recorren la lista con los mismos filtros que trae la dirección.
  const position = conversations.findIndex((item) => item.id === id);
  const previous = position > 0 ? conversations[position - 1] : undefined;
  const next = position >= 0 ? conversations[position + 1] : undefined;
  const isLastLoaded = position >= 0 && position === conversations.length - 1;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = listQuery;
  useEffect(() => {
    if (isLastLoaded && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [isLastLoaded, hasNextPage, isFetchingNextPage, fetchNextPage]);

  // El foco pasa al título al abrir cada conversación, no en cada refresco de datos.
  useEffect(() => {
    if (conversationId) headingRef.current?.focus({ preventScroll: true });
  }, [conversationId]);

  const contactName = conversation?.contactName;
  useEffect(() => {
    // Título propio también en carga y error (sin nombre aún, el de la sección).
    document.title = contactName
      ? t('conversations.detail.documentTitle', { name: contactName, app: t('common.appName') })
      : t('conversations.documentTitle', { app: t('common.appName') });
  }, [contactName, t]);

  const backHref = `${CONVERSATIONS_PATH}${search}`;
  const reportError = (error: unknown) => {
    showError(withRequestId(t('conversations.actions.error'), error, t('errors.requestId')));
  };

  // Tomar, devolver y cerrar cambian los botones del chat: el que tenía el foco desaparece, así que el foco vuelve al título.
  const focusTitle = () => headingRef.current?.focus({ preventScroll: true });
  const handleTake = () => {
    if (!id) return;
    takeMutation.mutate(id, {
      onSuccess: () => {
        showSuccess(t('conversations.actions.taken'));
        focusTitle();
      },
      // El contrato fija el 409 de «tomar» como «ya la tomó otra persona»: reintentar no sirve, se dice tal cual.
      onError: (error) => {
        if (error instanceof ApiError && error.status === 409) {
          showError(withRequestId(t('conversations.actions.takenByOther'), error, t('errors.requestId')));
          focusTitle();
          return;
        }
        reportError(error);
      },
    });
  };
  const handleRelease = () => {
    if (!id) return;
    releaseMutation.mutate(id, {
      onSuccess: () => {
        showSuccess(t('conversations.actions.released'));
        focusTitle();
      },
      onError: reportError,
    });
  };
  const handleAssign = (assigneeId: string | null) => {
    if (!id) return;
    assignMutation.mutate(
      { id, assigneeId },
      { onSuccess: () => showSuccess(t('conversations.assignment.saved')), onError: reportError },
    );
  };
  const confirmClose = () => {
    if (!id) return;
    setShowCloseConfirm(false);
    closeMutation.mutate(id, {
      onSuccess: () => {
        showSuccess(t('conversations.actions.closed'));
        focusTitle();
      },
      onError: reportError,
    });
  };
  const hrefFor = (target: { id: string } | undefined) => (target ? `${conversationPath(target.id)}${search}` : null);

  if (detailQuery.isLoading) {
    return (
      <div ref={pageRef} className="flex w-full min-w-0 overflow-hidden">
        <ConversationDetailSkeleton />
      </div>
    );
  }

  if (!conversation) {
    const status = detailQuery.error instanceof ApiError ? detailQuery.error.status : undefined;
    const isNotFound = status === HTTP_NOT_FOUND;
    const isForbidden = status === HTTP_FORBIDDEN;
    const title = isNotFound
      ? t('conversations.detail.notFound')
      : isForbidden
        ? t('conversations.detail.forbidden')
        : t('conversations.detail.loadError');
    return (
      <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-4`}>
        <DetailHeader title={title} headingRef={headingRef} backFallback={CONVERSATIONS_PATH} backLabel={t('conversations.detail.backAria')} />
        <ErrorState
          error={detailQuery.error}
          {...(isNotFound ? { title: t('errors.notFound') } : {})}
          message={isNotFound ? t('conversations.detail.notFoundDesc') : t('conversations.detail.loadErrorDesc')}
          {...(!isNotFound && !isForbidden ? { onRetry: () => void detailQuery.refetch() } : {})}
        />
      </div>
    );
  }

  return (
    <div
      ref={pageRef}
      className="flex h-[calc(100dvh-16rem)] w-full min-w-0 overflow-hidden lg:h-[calc(100dvh-10rem)]"
    >
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <ChatView
          key={conversation.id}
          {...(quickReplies ? { quickReplies } : {})}
          conversation={conversation}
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
          onRequestCallback={() => setShowCallbackDialog(true)}
          isMutating={{
            taking: takeMutation.isPending,
            releasing: releaseMutation.isPending,
            closing: closeMutation.isPending,
            sending: sendMessageMutation.isPending,
          }}
          listHref={backHref}
          headingRef={headingRef}
          contactHref={contactPath(conversation.contactId)}
          showOpportunity={opportunityEnabled}
          opportunity={opportunityQuery.data ?? null}
          isLoadingOpportunity={opportunityQuery.isLoading}
          opportunityError={opportunityQuery.error}
          onRetryOpportunity={() => void opportunityQuery.refetch()}
          {...(position >= 0 ? { neighbors: { previousHref: hrefFor(previous), nextHref: hrefFor(next) } } : {})}
        />
      </div>

      <CallbackRequestDialog
        conversationId={conversation.id}
        isOpen={showCallbackDialog}
        onClose={() => setShowCallbackDialog(false)}
      />

      <Dialog
        isOpen={showCloseConfirm}
        onClose={() => setShowCloseConfirm(false)}
        maxWidth="sm"
        title={t('conversations.actions.closeTitle')}
        description={t('conversations.confirm_close')}
        dismissible={false}
      >
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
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
    </div>
  );
};
