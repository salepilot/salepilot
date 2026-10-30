/* eslint-disable i18next/no-literal-string -- clases de Tailwind calculadas, nunca texto visible */
import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Select, Icon } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import type { components } from '@/shared/api';
import type { ConversationViewModel } from '../api/mappers';
import { HANDOFF_REASON_LABEL } from '../api/conversations.constants';
import { BANNER_BAR_CLASS } from './conversations.styles';

interface HandoffBannerProps {
  conversation: ConversationViewModel;
  onTake: () => void;
  onRelease: () => void;
  onClose: () => void;
  isTaking: boolean;
  isReleasing: boolean;
  isClosing: boolean;
  assignees?: components['schemas']['TeamMember'][];
  assigneesError?: Error | null;
  isLoadingAssignees?: boolean;
  onRetryAssignees?: () => void;
  onAssign?: (assigneeId: string | null) => void;
  canManageAssignment?: boolean;
  isAssigning?: boolean;
  /** Espacio reducido (ficha del contacto abierta): texto y controles en filas separadas. */
  compact?: boolean;
}

export const HandoffBanner: React.FC<HandoffBannerProps> = ({
  conversation,
  onTake,
  onRelease,
  onClose,
  isTaking,
  isReleasing,
  isClosing,
  assignees = [],
  assigneesError,
  isLoadingAssignees = false,
  onRetryAssignees,
  onAssign,
  canManageAssignment = false,
  isAssigning = false,
  compact = false,
}) => {
  const { t } = useTranslation();
  const { checkPermission, user } = useRBAC();
  const canTake = checkPermission('take_conversations').allowed;
  const activeAssignees = assignees.filter((assignee) => assignee.status === 'active');
  const selectedAssigneeUnavailable = conversation.assigneeId !== null && !assignees.some((assignee) => assignee.id === conversation.assigneeId);
  const showAssignment = canManageAssignment && conversation.status !== 'closed';
  const assignmentId = `conversation-assignee-${conversation.id}`;
  const assignmentControl = showAssignment ? (
    <div className="flex w-full min-w-0 items-center gap-2 sm:w-44">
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

  const bannerClass = `${BANNER_BAR_CLASS} ${compact ? 'flex-col items-stretch' : ''}`;
  const controlsClass = `ml-auto flex w-full flex-wrap items-center gap-2 ${compact ? 'sm:w-full' : 'sm:w-auto'}`;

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
        <div className={controlsClass}>
          {assignmentControl}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onRelease} isLoading={isReleasing} className="flex-1 sm:flex-none">
              <Icon name="UserMinus" size={14} className="mr-1.5" />
              {t('conversations.handoff.release')}
            </Button>
            <Button variant="outline" size="sm" onClick={onClose} isLoading={isClosing} className="flex-1 sm:flex-none text-[var(--color-danger-text)]">
              <Icon name="CircleCheck" size={14} className="mr-1.5" />
              {t('conversations.handoff.close')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isWaiting = conversation.status === 'waiting_agent';

  return (
    <div role={isWaiting ? 'alert' : undefined} className={`${bannerClass} ${isWaiting ? 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]' : 'bg-[var(--color-surface-subtle)] text-[var(--color-text)]'}`}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Icon name={isWaiting ? 'CircleAlert' : 'Bot'} size={20} className="shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-bold">{isWaiting ? t('conversations.handoff.waiting_title') : t('conversations.handoffExtra.bot_title')}</p>
          <p className="text-xs">
            {!canTake
              ? t('conversations.handoff.no_permission')
              : isWaiting && conversation.handoffReason
                ? t(HANDOFF_REASON_LABEL[conversation.handoffReason])
                : isWaiting
                  ? t('conversations.handoff.waiting_desc')
                  : t('conversations.handoffExtra.bot_desc')}
          </p>
        </div>
      </div>
      <div className={controlsClass}>
        {assignmentControl}
        {canTake && (
          <Button onClick={onTake} isLoading={isTaking} size="sm" variant={isWaiting ? 'primary' : 'outline'} className="w-full sm:w-auto">
            <Icon name="UserPlus" size={16} className="mr-2" />
            {t('conversations.handoff.take')}
          </Button>
        )}
      </div>
    </div>
  );
};
