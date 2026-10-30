import React from 'react';
import type { ChannelViewModel } from '../api/mappers';
import { Card, Badge, Switch, Icon } from '@/shared/ui';
import { ChannelTypeIcon } from './channelIcons';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { CHANNEL_STATUSES } from '../channels.constants';

interface ChannelCardProps {
  channel: ChannelViewModel;
  onToggleStatus: (id: string, newStatus: 'active' | 'inactive') => void;
  isUpdating?: boolean;
  readOnly?: boolean;
  /** Sin conexión no se permite cambiar el estado del canal. */
  offline?: boolean;
}

const CHANNEL_COLORS = {
  whatsapp: 'text-[var(--color-success-text)]',
  instagram: 'text-[var(--color-primary)]',
  messenger: 'text-[var(--color-info-text)]',
  web_chat: 'text-[var(--color-warning-text)]',
} as const;

export const ChannelCard: React.FC<ChannelCardProps> = ({ channel, onToggleStatus, isUpdating = false, readOnly = false, offline = false }) => {
  const { t } = useTranslation();
  const color = CHANNEL_COLORS[channel.type];

  const renderStatusBadge = () => {
    if (channel.status === 'active') {
      return (
        <Badge variant="success" className="gap-1 text-xs">
          <Icon name="CircleCheck" size={12} /> {t('settings.channelCard.connected')}
        </Badge>
      );
    }
    if (channel.connectionStatus === CHANNEL_STATUSES.needsAttention) {
      return (
        <Badge variant="warning" className="gap-1 text-xs">
          <Icon name="TriangleAlert" size={12} /> {t('settings.channelCard.needsAttention')}
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" className="gap-1 text-xs">
        <Icon name="CircleX" size={12} /> {t('settings.channelCard.disconnected')}
      </Badge>
    );
  };

  // Solo se muestra la cuenta si el servidor la informa; no se inventan identificadores.
  const maskedAccount = channel.phoneNumber ? `•••• •••• ${channel.phoneNumber.slice(-4)}` : t('settings.connect.accountUnknown');

  return (
    <Card className="p-5 space-y-4 h-full">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-11 h-11 rounded-2xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
          <ChannelTypeIcon type={channel.type} size={20} className={color} />
        </div>
        <div className="min-w-0">
          <h2 className="font-bold text-sm text-[var(--color-text)] leading-tight truncate">{channel.name}</h2>
          <p className="text-xs font-mono text-[var(--color-text-muted)] truncate">{maskedAccount}</p>
        </div>
      </div>

      <div>{renderStatusBadge()}</div>

      <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl flex flex-wrap items-center justify-between gap-1 text-xs text-[var(--color-text-muted)] border border-[var(--color-border)]">
        <span>{t('settings.channelCard.lastSync')}</span>
        <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
          {channel.lastSyncAt ? formatDateTime(channel.lastSyncAt) : t('settings.channelCard.neverSynced')}
        </span>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border)]">
        <Switch
          checked={channel.status === 'active'}
          onChange={(event) => onToggleStatus(channel.id, event.target.checked ? 'active' : 'inactive')}
          disabled={readOnly || isUpdating || offline}
          aria-label={t('settings.connect.toggleChannel', { name: channel.name })}
          {...(offline ? { title: t('common.offline') } : {})}
        />
        <span className="text-xs text-[var(--color-text-muted)] font-medium">
          {channel.status === 'active' ? t('settings.channelCard.active') : t('settings.channelCard.inactive')}
        </span>
      </div>
    </Card>
  );
};
