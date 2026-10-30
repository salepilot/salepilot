import React from 'react';
import type { ChannelViewModel } from '../api/mappers';
import { Card, Badge, Switch, Icon } from '@/shared/ui';
import { MessageSquare, Globe, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { InstagramIcon, FacebookIcon } from './channelIcons';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { CHANNEL_STATUSES } from '../channels.constants';

interface ChannelCardProps {
  channel: ChannelViewModel;
  onToggleStatus: (id: string, newStatus: 'active' | 'inactive') => void;
  isUpdating?: boolean;
  readOnly?: boolean;
}

const ICONS = {
  whatsapp: { Icon: MessageSquare, color: 'text-[var(--color-success-text)]' },
  instagram: { Icon: InstagramIcon, color: 'text-pink-600' },
  messenger: { Icon: FacebookIcon, color: 'text-[var(--color-primary)]' },
  web_chat: { Icon: Globe, color: 'text-indigo-600' },
} as const;

export const ChannelCard: React.FC<ChannelCardProps> = ({ channel, onToggleStatus, isUpdating = false, readOnly = false }) => {
  const { t } = useTranslation();
  const { Icon: ChannelIconComponent, color } = ICONS[channel.type];

  const renderStatusBadge = () => {
    if (channel.status === 'active') {
      return (
        <Badge variant="success" className="gap-1 text-xs">
          <Icon icon={CheckCircle2} size="xs" aria-hidden="true" /> {t('settings.channelCard.connected')}
        </Badge>
      );
    }
    if (channel.connectionStatus === CHANNEL_STATUSES.needsAttention) {
      return (
        <Badge variant="warning" className="gap-1 text-xs">
          <Icon icon={AlertTriangle} size="xs" aria-hidden="true" /> {t('settings.channelCard.needsAttention')}
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" className="gap-1 text-xs">
        <Icon icon={XCircle} size="xs" aria-hidden="true" /> {t('settings.channelCard.disconnected')}
      </Badge>
    );
  };

  // Solo se muestra la cuenta si el servidor la informa; no se inventan identificadores.
  const maskedAccount = channel.phoneNumber ? `•••• •••• ${channel.phoneNumber.slice(-4)}` : t('settings.connect.accountUnknown');

  return (
    <Card className="p-5 space-y-4 hover:border-[var(--color-border-strong)] transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
            <Icon icon={ChannelIconComponent} size="md" aria-hidden="true" className={color} />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-[var(--color-text)] leading-tight truncate">{channel.name}</h3>
            <p className="text-xs font-mono text-[var(--color-text-muted)]">{maskedAccount}</p>
          </div>
        </div>
        <div className="shrink-0">{renderStatusBadge()}</div>
      </div>

      <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl flex items-center justify-between text-xs text-[var(--color-text-muted)] border border-[var(--color-border)]">
        <span>{t('settings.channelCard.lastSync')}</span>
        <span className="font-medium text-[var(--color-text)]">
          {channel.lastSyncAt
            ? formatDateTime(channel.lastSyncAt, { dateStyle: undefined, timeStyle: 'short' })
            : t('settings.channelCard.neverSynced')}
        </span>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border)]">
        <Switch
          checked={channel.status === 'active'}
          onChange={(event) => onToggleStatus(channel.id, event.target.checked ? 'active' : 'inactive')}
          disabled={readOnly || isUpdating}
          aria-label={t('settings.connect.toggleChannel', { name: channel.name })}
        />
        <span className="text-xs text-[var(--color-text-muted)] font-medium">
          {channel.status === 'active' ? t('settings.channelCard.active') : t('settings.channelCard.inactive')}
        </span>
      </div>
    </Card>
  );
};
