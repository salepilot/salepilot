import React from 'react';
import { Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { MessageViewModel } from '../api/mappers';

interface DeliveryStatusProps {
  status: MessageViewModel['status'];
  onRetry?: (() => void) | undefined;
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
        className="inline-flex items-center gap-1 min-h-6 text-inherit underline"
      >
        <Icon name="CircleAlert" size={12} />
        <span className="text-xs font-bold">{t('conversations.messages.failed')}. {t('conversations.messages.retry')}</span>
      </button>
    );
  }

  if (status === 'sending') {
    return <span className="text-xs">{t('conversations.messages.sending')}</span>;
  }

  const label = status === 'read' ? t('conversations.messages.read') : status === 'delivered' ? t('conversations.messages.delivered') : t('conversations.messages.sent');

  return (
    <span className="inline-flex items-center">
      <Icon name={status === 'sent' ? 'Check' : 'CheckCheck'} size={12} className={status === 'read' ? 'stroke-[3]' : ''} />
      <span className="sr-only">{label}</span>
    </span>
  );
};
