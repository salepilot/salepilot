import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { UserPlus, UserMinus, CheckCircle, AlertCircle, Bot, Lock } from 'lucide-react';
import { Button, Select } from '@/shared/ui';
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
}) => {
  const { t } = useTranslation();
  const { checkPermission, user } = useRBAC();
  const canTake = checkPermission('take_conversations').allowed;
  const activeAssignees = assignees.filter((assignee) => assignee.status === 'active');
  const selectedAssigneeUnavailable = conversation.assigneeId !== null && !assignees.some((assignee) => assignee.id === conversation.assigneeId);
  const showAssignment = canManageAssignment && conversation.status !== 'closed';
  const assignmentId = `conversation-assignee-${conversation.id}`;
  const assignmentControl = showAssignment ? (
    <div className="w-full sm:w-56">
      {assigneesError ? (
        <div role="alert" className="flex items-center gap-2 text-xs">
          <span>{t('conversations.assignment.loadError')}</span>
          {onRetryAssignees && (
            <Button type="button" variant="outline" size="sm" onClick={onRetryAssignees}>
              {t('common.retry')}
            </Button>
          )}
        </div>
      ) : (
        <label htmlFor={assignmentId} className="block space-y-1 text-xs font-medium">
          <span>{t('conversations.assignment.label')}</span>
          <Select
            id={assignmentId}
            aria-label={t('conversations.assignment.label')}
            value={conversation.assigneeId ?? ''}
            disabled={isLoadingAssignees || isAssigning}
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
          {isLoadingAssignees && <span role="status">{t('conversations.assignment.loading')}</span>}
        </label>
      )}
    </div>
  ) : null;

  if (conversation.status === 'closed') {
    return (
      <div className={`${BANNER_BAR_CLASS} justify-center bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-muted)] font-medium`}>
        <span className="flex items-center gap-2">
          <CheckCircle size={14} aria-hidden="true" />
          {t('conversations.handoff.closed')}
        </span>
      </div>
    );
  }

  if (conversation.status === 'agent_active') {
    const isMine = conversation.assigneeId !== null && conversation.assigneeId === user?.id;
    if (!isMine) {
      return (
        <div className={`${BANNER_BAR_CLASS} bg-[var(--color-surface-subtle)]`}>
          <div className="flex items-center gap-2 text-xs text-[var(--color-text)]">
            <Lock size={14} aria-hidden="true" />
            <span>
              <strong>{t('conversations.handoffExtra.other_title')}.</strong> {t('conversations.handoffExtra.other_desc')}
            </span>
          </div>
          {assignmentControl}
        </div>
      );
    }
    return (
      <div className={`${BANNER_BAR_CLASS} bg-[var(--color-surface-subtle)]`}>
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
          <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[var(--color-success)]" />
          {t('conversations.handoff.active_me')}
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button variant="outline" size="sm" onClick={onRelease} isLoading={isReleasing} className="flex-1 sm:flex-none">
            <UserMinus size={14} aria-hidden="true" className="mr-1.5" />
            {t('conversations.handoff.release')}
          </Button>
          <Button variant="outline" size="sm" onClick={onClose} isLoading={isClosing} className="flex-1 sm:flex-none text-[var(--color-danger-text)]">
            <CheckCircle size={14} aria-hidden="true" className="mr-1.5" />
            {t('conversations.handoff.close')}
          </Button>
        </div>
        {assignmentControl}
      </div>
    );
  }

  const isWaiting = conversation.status === 'waiting_agent';
  const Icon = isWaiting ? AlertCircle : Bot;

  return (
    <div role={isWaiting ? 'alert' : undefined} className={`${BANNER_BAR_CLASS} ${isWaiting ? 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]' : 'bg-[var(--color-surface-subtle)] text-[var(--color-text)]'}`}>
      <div className="flex items-center gap-3 min-w-0">
        <Icon size={20} aria-hidden="true" className="shrink-0" />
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
      {assignmentControl}
      {canTake && (
        <Button onClick={onTake} isLoading={isTaking} size="sm" variant={isWaiting ? 'primary' : 'outline'} className="w-full sm:w-auto">
          <UserPlus size={16} aria-hidden="true" className="mr-2" />
          {t('conversations.handoff.take')}
        </Button>
      )}
    </div>
  );
};
