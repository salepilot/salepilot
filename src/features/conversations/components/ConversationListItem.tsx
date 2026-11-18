import React from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, Icon } from '@/shared/ui';
import { formatRelativeTime, useTranslation } from '@/shared/i18n';
import type { ConversationViewModel } from '../api/mappers';
import type { OpportunityDto } from '../api/opportunity.constants';
import { OPPORTUNITY_STATUS_LABEL, OPPORTUNITY_STATUS_VARIANT } from '../api/opportunity.constants';
import { ResponseDueBadge } from './ResponseDueBadge';
import { CHANNEL_LABEL, CONVERSATION_STATUS_LABEL, CONVERSATION_STATUS_VARIANT } from '../api/conversations.constants';

interface ConversationListItemProps {
  conversation: ConversationViewModel;
  /** Oportunidad de esta conversación (solo con la función `crm.pipeline`). */
  opportunity?: OpportunityDto | undefined;
  /** Dirección de la ficha, con los filtros de la lista para poder volver a ellos. */
  to: string;
}

/** Tarjeta de la lista (hasta `xl`): toda la tarjeta es un enlace real a la ficha de la conversación. */
export const ConversationListItem: React.FC<ConversationListItemProps> = ({ conversation, opportunity, to }) => {
  const { t } = useTranslation();
  const isInbound = conversation.lastMessageDirection === 'inbound';
  const hasUnread = conversation.unreadCount > 0;

  return (
    <Link
      to={to}
      aria-label={
        hasUnread
          ? t('conversations.list.openAriaUnread', { name: conversation.contactName, count: conversation.unreadCount })
          : t('conversations.list.openAria', { name: conversation.contactName })
      }
      className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]"
    >
      <Card className="flex h-full gap-3 transition group-hover:border-[var(--color-border-strong)] group-hover:bg-[var(--color-surface-hover)] group-focus-visible:border-[var(--color-primary)]">
        <div
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-primary-light)] font-bold uppercase text-[var(--color-primary)]"
        >
          {conversation.contactName.charAt(0)}
        </div>

        <div className="flex-1 min-w-0">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-[var(--color-text)] group-hover:text-[var(--color-primary)]">{conversation.contactName}</span>
            <span className="shrink-0 text-[11px] text-[var(--color-text-muted)]">{formatRelativeTime(conversation.lastMessageAt)}</span>
          </div>

          <div className="mb-2 flex items-center gap-1.5">
            <Icon name={isInbound ? 'ArrowDownLeft' : 'ArrowUpRight'} size={13} className="shrink-0 text-[var(--color-text-subtle)]" />
            <span className="sr-only">
              {t(conversation.lastMessageDirection === 'inbound' ? 'conversations.messages.incoming' : 'conversations.messages.outgoing')}
            </span>
            <p className={`text-xs truncate ${hasUnread ? 'font-bold text-[var(--color-text)]' : 'text-[var(--color-text-muted)]'}`}>
              {conversation.lastMessagePreview || t('conversations.no_messages')}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 flex-wrap">
              <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-text-muted)]">
                {t(CHANNEL_LABEL[conversation.channel])}
              </span>
              <Badge variant={CONVERSATION_STATUS_VARIANT[conversation.status]} size="sm">
                {t(CONVERSATION_STATUS_LABEL[conversation.status])}
              </Badge>
              {opportunity && (
                <Badge variant={OPPORTUNITY_STATUS_VARIANT[opportunity.status]} size="sm">
                  {t(OPPORTUNITY_STATUS_LABEL[opportunity.status])}
                </Badge>
              )}
              <ResponseDueBadge dueAt={conversation.responseDueAt} />
              {conversation.handoffDeferred && conversation.status === 'bot_active' && (
                <Badge variant="warning" size="sm" className="gap-1">
                  <Icon name="Clock" size={11} />
                  {t('conversations.handoff.deferredBadge')}
                </Badge>
              )}
            </div>

            {hasUnread && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[11px] font-bold text-[var(--color-primary-contrast)] shadow-sm">
                {conversation.unreadCount > 9 ? t('conversations.list.unreadMany') : conversation.unreadCount}
              </span>
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
};
