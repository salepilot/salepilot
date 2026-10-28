import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { UserPlus, UserMinus, CheckCircle, AlertCircle, Bot, Lock } from 'lucide-react';
import { Button } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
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
}

export const HandoffBanner: React.FC<HandoffBannerProps> = ({ conversation, onTake, onRelease, onClose, isTaking, isReleasing, isClosing }) => {
  const { t } = useTranslation();
  const { checkPermission, user } = useRBAC();
  const canTake = checkPermission('take_conversations').allowed;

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
      {canTake && (
        <Button onClick={onTake} isLoading={isTaking} size="sm" variant={isWaiting ? 'primary' : 'outline'} className="w-full sm:w-auto">
          <UserPlus size={16} aria-hidden="true" className="mr-2" />
          {t('conversations.handoff.take')}
        </Button>
      )}
    </div>
  );
};
