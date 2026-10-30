import React from 'react';
import { Check, CheckCheck, AlertCircle } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';
import type { MessageViewModel } from '../api/mappers';

interface DeliveryStatusProps {
  status: MessageViewModel['status'];
  onRetry?: () => void;
}

export const DeliveryStatus: React.FC<DeliveryStatusProps> = ({ status, onRetry }) => {
  const { t } = useTranslation();
  if (!status) return null;

  if (status === 'failed') {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onRetry?.();
        }}
        aria-label={t('conversations.messages.retryAria')}
        className="inline-flex items-center gap-1 min-h-6 text-[var(--color-danger-text)] underline"
      >
        <Icon icon={AlertCircle} size="xs" aria-hidden="true" />
        <span className="text-[11px] font-bold">{t('conversations.messages.failed')}. {t('conversations.messages.retry')}</span>
      </button>
    );
  }

  if (status === 'sending') {
    return <span className="text-[11px]">{t('conversations.messages.sending')}</span>;
  }

  const label = status === 'read' ? t('conversations.messages.read') : status === 'delivered' ? t('conversations.messages.delivered') : t('conversations.messages.sent');
  const IconComponent = status === 'sent' ? Check : CheckCheck;

  return (
    <span className="inline-flex items-center">
      <Icon icon={IconComponent} size="xs" variant={status === 'read' ? 'primary' : 'muted'} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
};
