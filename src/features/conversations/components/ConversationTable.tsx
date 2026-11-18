import React from 'react';
import { Link } from 'react-router-dom';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Badge, Icon, LinkButton, Tooltip } from '@/shared/ui';
import { formatRelativeTime, useTranslation } from '@/shared/i18n';
import type { ConversationViewModel } from '../api/mappers';
import type { OpportunityDto } from '../api/opportunity.constants';
import { OPPORTUNITY_NEXT_ACTION_LABEL, OPPORTUNITY_STATUS_LABEL, OPPORTUNITY_STATUS_VARIANT } from '../api/opportunity.constants';
import { ResponseDueBadge } from './ResponseDueBadge';
import { CHANNEL_LABEL, CONVERSATION_STATUS_LABEL, CONVERSATION_STATUS_VARIANT } from '../api/conversations.constants';

interface ConversationTableProps {
  conversations: ConversationViewModel[];
  /** Oportunidad por conversación (solo con la función `crm.pipeline`). */
  opportunities?: ReadonlyMap<string, OpportunityDto>;
  /** Dirección de la ficha de cada conversación, con los filtros de la lista. */
  getHref: (id: string) => string;
}

const NAME_LINK_CLASSES =
  'font-semibold text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

/**
 * Tabla de la lista (desde `xl`). El orden lo decide el servidor con `?sort=`, por eso las cabeceras
 * no son ordenables aquí: reordenar solo lo cargado contradiría la paginación por cursor.
 */
export const ConversationTable: React.FC<ConversationTableProps> = ({ conversations, opportunities, getHref }) => {
  const { t } = useTranslation();

  return (
    <Table density="compact">
      <TableHeader>
        <TableRow>
          <TableHead>{t('conversations.table.contact')}</TableHead>
          <TableHead>{t('conversations.table.channel')}</TableHead>
          <TableHead>{t('conversations.table.status')}</TableHead>
          {opportunities && <TableHead>{t('opportunity.column')}</TableHead>}
          <TableHead>{t('conversations.table.lastMessage')}</TableHead>
          <TableHead>{t('conversations.table.time')}</TableHead>
          <TableHead>{t('conversations.table.unread')}</TableHead>
          <TableHead className="text-right">{t('conversations.table.actions')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {conversations.map((conversation) => {
          const hasUnread = conversation.unreadCount > 0;
          const openLabel = t('conversations.list.openAria', { name: conversation.contactName });
          const opportunity = opportunities?.get(conversation.id);
          return (
            <TableRow key={conversation.id}>
              <TableCell className="min-w-40">
                <Link to={getHref(conversation.id)} className={NAME_LINK_CLASSES}>
                  {conversation.contactName}
                </Link>
              </TableCell>
              <TableCell>
                <Badge variant="neutral" size="sm">{t(CHANNEL_LABEL[conversation.channel])}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center gap-1">
                  <Badge variant={CONVERSATION_STATUS_VARIANT[conversation.status]} size="sm">
                    {t(CONVERSATION_STATUS_LABEL[conversation.status])}
                  </Badge>
                  <ResponseDueBadge dueAt={conversation.responseDueAt} />
                  {conversation.handoffDeferred && conversation.status === 'bot_active' && (
                    <Badge variant="warning" size="sm" className="gap-1">
                      <Icon name="Clock" size={11} />
                      {t('conversations.handoff.deferredBadge')}
                    </Badge>
                  )}
                </div>
              </TableCell>
              {opportunities && (
                <TableCell>
                  {opportunity ? (
                    <div className="flex flex-col items-start gap-1">
                      <Badge variant={OPPORTUNITY_STATUS_VARIANT[opportunity.status]} size="sm">
                        {t(OPPORTUNITY_STATUS_LABEL[opportunity.status])}
                      </Badge>
                      <span className="text-[11px] text-[var(--color-text-muted)]">
                        {t(OPPORTUNITY_NEXT_ACTION_LABEL[opportunity.nextAction])}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[var(--color-text-subtle)]">
                      <Icon name="Minus" size={14} />
                    </span>
                  )}
                </TableCell>
              )}
              <TableCell className="max-w-xs">
                <p className={`truncate text-xs ${hasUnread ? 'font-bold text-[var(--color-text)]' : 'text-[var(--color-text-muted)]'}`}>
                  <span className="sr-only">
                    {t(conversation.lastMessageDirection === 'inbound' ? 'conversations.messages.incoming' : 'conversations.messages.outgoing')}
                    {': '}
                  </span>
                  {conversation.lastMessagePreview || t('conversations.no_messages')}
                </p>
              </TableCell>
              <TableCell className="whitespace-nowrap text-xs text-[var(--color-text-muted)]">
                {formatRelativeTime(conversation.lastMessageAt)}
              </TableCell>
              <TableCell>
                {hasUnread ? (
                  <span
                    className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[11px] font-bold text-[var(--color-primary-contrast)]"
                    aria-label={t('conversations.list.unreadAria', { count: conversation.unreadCount })}
                  >
                    {conversation.unreadCount > 9 ? t('conversations.list.unreadMany') : conversation.unreadCount}
                  </span>
                ) : (
                  <span className="text-[var(--color-text-subtle)]">
                    <Icon name="Minus" size={14} />
                    <span className="sr-only">{t('conversations.table.noUnread')}</span>
                  </span>
                )}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end">
                  <Tooltip content={openLabel}>
                    <LinkButton to={getHref(conversation.id)} variant="outline" size="md" aria-label={openLabel}>
                      <Icon name="MessageSquare" size={16} />
                    </LinkButton>
                  </Tooltip>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
