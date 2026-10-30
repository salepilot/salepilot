import React, { useState } from 'react';
import type { ChannelViewModel } from '../api/mappers';
import { Card, Badge, Button, Dialog, Switch, Icon, IconButton } from '@/shared/ui';
import { ChannelTypeIcon } from './channelIcons';
import { LastSyncRow } from './LastSyncRow';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { CHANNEL_OPTIONS, CHANNEL_STATUSES } from '../channels.constants';

interface ChannelCardProps {
  channel: ChannelViewModel;
  onToggleStatus: (id: string, newStatus: 'active' | 'inactive') => void;
  /** Renueva la autorización de un canal que requiere atención. */
  onReconnect?: (channel: ChannelViewModel) => void;
  onDelete?: (id: string) => void;
  isUpdating?: boolean;
  readOnly?: boolean;
  /** Sin conexión no se permite cambiar el estado del canal. */
  offline?: boolean;
}

type PendingConfirm = 'deactivate' | 'delete' | null;

const REASON_MESSAGES: Record<NonNullable<ChannelViewModel['statusReason']>, TranslationKey> = {
  token_expired: 'settings.channelCard.reasons.token_expired',
  permission_revoked: 'settings.channelCard.reasons.permission_revoked',
  provider_error: 'settings.channelCard.reasons.provider_error',
};

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  onToggleStatus,
  onReconnect,
  onDelete,
  isUpdating = false,
  readOnly = false,
  offline = false,
}) => {
  const { t } = useTranslation();
  const [confirm, setConfirm] = useState<PendingConfirm>(null);
  const tone = CHANNEL_OPTIONS.find((option) => option.id === channel.type)?.color ?? '';
  const needsAttention = channel.status !== 'active' && channel.connectionStatus === CHANNEL_STATUSES.needsAttention;
  const blocked = readOnly || offline;

  const renderStatusBadge = () => {
    if (channel.status === 'active') {
      return (
        <Badge variant="success" className="gap-1 text-xs">
          <Icon name="CircleCheck" size={12} /> {t('settings.channelCard.connected')}
        </Badge>
      );
    }
    if (needsAttention) {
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
  const account = channel.phoneNumber
    ? `•••• •••• ${channel.phoneNumber.slice(-4)}`
    : (channel.accountLabel ?? t('settings.connect.accountUnknown'));

  const handleSwitch = (checked: boolean) => {
    if (checked) onToggleStatus(channel.id, 'active');
    else setConfirm('deactivate');
  };

  const closeConfirm = () => setConfirm(null);

  const handleConfirm = () => {
    if (confirm === 'deactivate') onToggleStatus(channel.id, 'inactive');
    if (confirm === 'delete') onDelete?.(channel.id);
    closeConfirm();
  };

  return (
    <Card className="p-5 space-y-4 h-full">
      <div className="flex items-center gap-3 min-w-0">
        <div className={`w-11 h-11 rounded-2xl border border-[var(--color-border)] flex items-center justify-center shrink-0 ${tone}`}>
          <ChannelTypeIcon type={channel.type} size={20} />
        </div>
        <div className="min-w-0">
          <h2 className="font-bold text-sm text-[var(--color-text)] leading-tight truncate">{channel.name}</h2>
          <p className="text-xs font-mono text-[var(--color-text-muted)] truncate">{account}</p>
        </div>
      </div>

      <div>{renderStatusBadge()}</div>

      {needsAttention && (
        <div
          role="note"
          className="p-3 bg-[var(--color-warning-bg)] border border-[var(--color-warning)]/30 rounded-xl text-xs text-[var(--color-warning-text)] flex items-start gap-2"
        >
          <Icon name="TriangleAlert" size={15} className="shrink-0 mt-0.5" />
          <span>{t(channel.statusReason ? REASON_MESSAGES[channel.statusReason] : 'settings.channelCard.reasons.default')}</span>
        </div>
      )}

      <LastSyncRow label={t('settings.channelCard.lastSync')} emptyLabel={t('settings.channelCard.neverSynced')} value={channel.lastSyncAt} />

      <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border)]">
        <Switch
          checked={channel.status === 'active'}
          onChange={(event) => handleSwitch(event.target.checked)}
          disabled={blocked || isUpdating}
          aria-label={t('settings.connect.toggleChannel', { name: channel.name })}
          {...(offline ? { title: t('common.offline') } : {})}
        />
        <span className="text-xs text-[var(--color-text-muted)] font-medium flex-1">
          {channel.status === 'active' ? t('settings.channelCard.active') : t('settings.channelCard.inactive')}
        </span>
        {!readOnly && needsAttention && onReconnect && (
          <IconButton
            aria-label={t('settings.channelCard.reconnect', { name: channel.name })}
            variant="outline"
            disabled={offline || isUpdating}
            onClick={() => onReconnect(channel)}
            icon={<Icon name="Plug" size={18} />}
          />
        )}
        {!readOnly && onDelete && (
          <IconButton
            aria-label={t('settings.channelCard.delete', { name: channel.name })}
            variant="ghost"
            disabled={offline || isUpdating}
            onClick={() => setConfirm('delete')}
            icon={<Icon name="Trash2" size={18} className="text-[var(--color-danger-text)]" />}
          />
        )}
      </div>

      <Dialog
        isOpen={confirm !== null}
        onClose={closeConfirm}
        title={confirm === 'delete' ? t('settings.channelCard.deleteTitle') : t('settings.channelCard.deactivateTitle')}
      >
        <div className="space-y-4 text-xs">
          <p className="text-[var(--color-text-muted)]">
            {confirm === 'delete'
              ? t('settings.channelCard.deleteMessage', { name: channel.name })
              : t('settings.channelCard.deactivateMessage', { name: channel.name })}
          </p>
          <p className="text-[var(--color-text-muted)]">
            {confirm === 'delete' ? t('settings.channelCard.deleteImpact') : t('settings.channelCard.deactivateImpact')}
          </p>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" size="sm" onClick={closeConfirm}>
              <Icon name="X" size={13} />
              <span>{t('common.cancel')}</span>
            </Button>
            <Button type="button" variant="danger" size="sm" onClick={handleConfirm}>
              <Icon name={confirm === 'delete' ? 'Trash2' : 'Power'} size={13} />
              <span>{confirm === 'delete' ? t('settings.channelCard.deleteConfirm') : t('settings.channelCard.deactivateConfirm')}</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
};
