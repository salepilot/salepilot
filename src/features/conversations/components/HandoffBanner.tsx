import React from 'react';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { Button, Select, Icon } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import type { components } from '@/shared/api';
import type { ConversationViewModel } from '../api/mappers';
import { HANDOFF_REASON_LABEL } from '../api/conversations.constants';
import { BANNER_BAR_CLASS } from './conversations.styles';

interface HandoffBannerProps {
  conversation: ConversationViewModel;
  onTake: () => void;
  isTaking: boolean;
  assignees?: components['schemas']['TeamMember'][] | undefined;
  assigneesError?: Error | null | undefined;
  isLoadingAssignees?: boolean | undefined;
  onRetryAssignees?: (() => void) | undefined;
  onAssign?: ((assigneeId: string | null) => void) | undefined;
  canManageAssignment?: boolean | undefined;
  isAssigning?: boolean | undefined;
  /** Abre el diálogo para agendar una devolución de llamada en un traspaso diferido. */
  onRequestCallback?: (() => void) | undefined;
}

export const HandoffBanner: React.FC<HandoffBannerProps> = ({
  conversation,
  onTake,
  isTaking,
  assignees = [],
  assigneesError,
  isLoadingAssignees = false,
  onRetryAssignees,
  onAssign,
  canManageAssignment = false,
  isAssigning = false,
  onRequestCallback,
}) => {
  const { t } = useTranslation();
  const { checkPermission, user } = useRBAC();
  const canTake = checkPermission('take_conversations').allowed;
  const activeAssignees = assignees.filter((assignee) => assignee.status === 'active');
  const selectedAssigneeUnavailable = conversation.assigneeId !== null && !assignees.some((assignee) => assignee.id === conversation.assigneeId);
  const showAssignment = canManageAssignment && conversation.status !== 'closed';
  const assignmentId = `conversation-assignee-${conversation.id}`;
  const assignmentControl = showAssignment ? (
    <div className={`flex min-w-0 items-center gap-2 ${assigneesError ? 'basis-full sm:w-auto sm:basis-auto' : 'flex-1 basis-24 sm:w-44 sm:flex-none sm:basis-auto'}`}>
      <Icon name="UserRound" size={15} className="hidden shrink-0 text-[var(--color-text-muted)] sm:block" />
      <div className="min-w-0 flex-1">
        {assigneesError ? (
          <div role="alert" className="flex items-center gap-2 text-xs">
            <span>{t('conversations.assignment.loadError')}</span>
            {onRetryAssignees && (
              <Button type="button" variant="outline" size="sm" onClick={onRetryAssignees}>
                <Icon name="RefreshCw" size={12} />
                <span>{t('common.retry')}</span>
              </Button>
            )}
          </div>
        ) : (
          <>
            <label htmlFor={assignmentId} className="sr-only">
              {t('conversations.assignment.label')}
            </label>
            <Select
              id={assignmentId}
              aria-label={t('conversations.assignment.label')}
              value={conversation.assigneeId ?? ''}
              disabled={isLoadingAssignees || isAssigning}
              className="min-h-9 py-1.5 text-xs font-semibold"
              onChange={(event) => {
                const assigneeId = event.target.value || null;
                if (assigneeId !== conversation.assigneeId) onAssign?.(assigneeId);
              }}
            >
              <option value="">{t('conversations.assignment.unassigned')}</option>
              {selectedAssigneeUnavailable && conversation.assigneeId && (
                <option value={conversation.assigneeId} disabled>
                  {t('conversations.assignment.inactive')}
                </option>
              )}
              {activeAssignees.map((assignee) => (
                <option key={assignee.id} value={assignee.id}>
                  {assignee.fullName}
                </option>
              ))}
            </Select>
            {isLoadingAssignees && <span role="status" className="sr-only">{t('conversations.assignment.loading')}</span>}
          </>
        )}
      </div>
    </div>
  ) : null;

  const bannerClass = BANNER_BAR_CLASS;
  // eslint-disable-next-line i18next/no-literal-string -- clases de Tailwind, nunca texto visible
  const controlsClass = 'ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto';

  if (conversation.status === 'closed') {
    return (
      <div className={`${BANNER_BAR_CLASS} justify-center bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-muted)] font-medium`}>
        <span className="flex items-center gap-2">
          <Icon name="CircleCheck" size={14} />
          {t('conversations.handoff.closed')}
        </span>
      </div>
    );
  }

  if (conversation.status === 'agent_active') {
    const isMine = conversation.assigneeId !== null && conversation.assigneeId === user?.id;
    if (!isMine) {
      return (
        <div className={`${bannerClass} gap-2 bg-[var(--color-surface-subtle)]`}>
          <div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-[var(--color-text)]">
            <Icon name="Lock" size={14} className="shrink-0" />
            <span>
              <strong>{t('conversations.handoffExtra.other_title')}.</strong> {t('conversations.handoffExtra.other_desc')}
            </span>
          </div>
          {assignmentControl}
        </div>
      );
    }
    return (
      <div className={`${bannerClass} gap-2 bg-[var(--color-surface-subtle)]`}>
        <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-success)]" />
          <span className="truncate">{t('conversations.handoff.active_me')}</span>
        </div>
        <div className={controlsClass}>{assignmentControl}</div>
      </div>
    );
  }

  const isWaiting = conversation.status === 'waiting_agent';
  const isDeferred = conversation.status === 'bot_active' && conversation.handoffDeferred;
  const callbackDate = conversation.callbackPreferredAt
    ? formatDateTime(conversation.callbackPreferredAt)
    : null;

  return (
    <div
      className={`${bannerClass} ${
        isWaiting
          ? 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]'
          : isDeferred
            ? 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]'
            : 'bg-[var(--color-surface-subtle)] text-[var(--color-text)]'
      }`}
    >
      <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
        <Icon name={isWaiting ? 'CircleAlert' : isDeferred ? 'Clock' : 'Bot'} size={20} className="shrink-0" />
        {/* Solo el texto es la región en vivo: con los controles dentro, cada cambio (carga, error, lista) releía todo el banner. */}
        <div role={isWaiting ? 'alert' : isDeferred ? 'status' : undefined} className="min-w-0">
          <p className="text-sm font-bold">
            {isWaiting
              ? t('conversations.handoff.waiting_title')
              : isDeferred
                ? t('conversations.handoff.deferred_title')
                : t('conversations.handoffExtra.bot_title')}
          </p>
          <p className="text-xs">
            {!canTake
              ? t('conversations.handoff.no_permission')
              : isWaiting && conversation.handoffReason
                ? t(HANDOFF_REASON_LABEL[conversation.handoffReason])
                : isWaiting
                  ? t('conversations.handoff.waiting_desc')
                  : isDeferred
                    ? t('conversations.handoff.deferred_desc')
                    : t('conversations.handoffExtra.bot_desc')}
          </p>
        </div>
      </div>
      <div className={controlsClass}>
        {isDeferred && callbackDate && (
          <p className="text-xs font-semibold">
            {t('conversations.handoff.callbackRequested', { date: callbackDate })}
          </p>
        )}
        {canTake && isDeferred && !callbackDate && conversation.callbackAvailable && onRequestCallback && (
          <Button onClick={onRequestCallback} size="sm" variant="outline" className="w-full gap-1.5 sm:w-auto">
            <Icon name="Phone" size={15} />
            <span>{t('conversations.handoff.callback')}</span>
          </Button>
        )}
        {assignmentControl}
        {canTake && (
          <Button onClick={onTake} isLoading={isTaking} size="sm" variant={isWaiting ? 'primary' : 'outline'} className="shrink-0">
            <Icon name="UserPlus" size={16} className="mr-2" />
            {t('conversations.handoff.take')}
          </Button>
        )}
      </div>
    </div>
  );
};
