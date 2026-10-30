import React, { useState } from 'react';
import type { IntegrationViewModel } from '../api/mappers';
import { Card, Badge, Button, Dialog, Icon } from '@/shared/ui';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { INTEGRATION_STATUSES } from '../channels.constants';
import type { TranslationKey } from '@/shared/i18n/types';

const PROVIDER_LABELS: Record<IntegrationViewModel['provider'], TranslationKey> = {
  shopify: 'settings.integrationCard.providerShopify',
  woocommerce: 'settings.integrationCard.providerWoo',
  custom_webhook: 'settings.integrationCard.providerWebhook',
};

interface IntegrationCardProps {
  integration: IntegrationViewModel;
  onSync: (id: string) => Promise<void>;
  onDisconnect: (id: string) => Promise<void>;
  isSyncing?: boolean;
  readOnly?: boolean;
  /** Sin conexión no se puede sincronizar, reconectar ni desconectar. */
  offline?: boolean;
}

export const IntegrationCard: React.FC<IntegrationCardProps> = ({
  integration,
  onSync,
  onDisconnect,
  isSyncing = false,
  readOnly = false,
  offline = false,
}) => {
  const { t } = useTranslation();
  const [showConfirmDisconnect, setShowConfirmDisconnect] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const handleSyncClick = async () => {
    setIsActionLoading(true);
    try {
      await onSync(integration.id);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDisconnectConfirm = async () => {
    setIsActionLoading(true);
    try {
      await onDisconnect(integration.id);
      setShowConfirmDisconnect(false);
    } finally {
      setIsActionLoading(false);
    }
  };

  const renderProviderIcon = () => {
    switch (integration.provider) {
      case 'shopify':
        return <Icon name="ShoppingBag" size={20} className="text-[var(--color-success-text)]" />;
      case 'woocommerce':
        return <Icon name="ShoppingBag" size={20} className="text-[var(--color-primary)]" />;
      case 'custom_webhook':
        return <Icon name="Database" size={20} className="text-[var(--color-info-text)]" />;
    }
  };

  const renderStatusBadge = () => {
    if (integration.status === 'connected') {
      return (
        <Badge variant="success" className="gap-1 text-xs">
          <Icon name="CircleCheck" size={12} /> {t('settings.integrationCard.connected')}
        </Badge>
      );
    }
    if (integration.status === INTEGRATION_STATUSES.syncing || isSyncing) {
      return (
        <Badge variant="info" className="gap-1 text-xs">
          <Icon name="RefreshCw" size={12} className="animate-spin" /> {t('settings.integrationCard.syncing')}
        </Badge>
      );
    }
    if (integration.status === INTEGRATION_STATUSES.syncError) {
      return (
        <Badge variant="danger" className="gap-1 text-xs">
          <Icon name="TriangleAlert" size={12} /> {t('settings.integrationCard.syncError')}
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" className="gap-1 text-xs">
        <Icon name="CircleX" size={12} /> {t('settings.integrationCard.disconnected')}
      </Badge>
    );
  };

  return (
    <Card className="p-5 space-y-4 h-full">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-11 h-11 rounded-2xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
          {renderProviderIcon()}
        </div>
        <div className="min-w-0">
          <h2 className="font-bold text-sm text-[var(--color-text)] leading-tight truncate">{integration.name}</h2>
          <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
            {t(PROVIDER_LABELS[integration.provider])}
          </p>
        </div>
      </div>

      <div>{renderStatusBadge()}</div>

      {integration.status === INTEGRATION_STATUSES.syncError && (
        <div className="p-3 bg-[var(--color-danger-bg)] border border-[var(--color-danger)]/20 rounded-xl text-xs text-[var(--color-danger-text)] flex items-center gap-2">
          <Icon name="TriangleAlert" size={15} className="text-[var(--color-danger)] shrink-0" />
          <span>{t('settings.integrationCard.syncFailure')}</span>
        </div>
      )}

      <div className="p-3 bg-[var(--color-surface-subtle)]/80 rounded-xl flex flex-wrap items-center justify-between gap-1 text-xs text-[var(--color-text-muted)] border border-[var(--color-border)]">
        <span className="flex items-center gap-1.5">
          <Icon name="Clock" size={13} className="text-[var(--color-text-subtle)]" />
          <span>{t('settings.integrationCard.lastSync')}</span>
        </span>
        <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
          {integration.lastSyncAt ? formatDateTime(integration.lastSyncAt) : t('settings.integrationCard.pending')}
        </span>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
        {integration.status === 'connected' ? (
          <>
            {!readOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowConfirmDisconnect(true)}
                disabled={isActionLoading || isSyncing || offline}
                className="text-xs py-1.5 text-[var(--color-danger-text)] border-[var(--color-danger)]/30 hover:bg-[var(--color-danger-bg)]"
                {...(offline ? { title: t('common.offline') } : {})}
              >
                <Icon name="Unplug" size={13} />
                <span>{t('settings.integrationCard.disconnect')}</span>
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleSyncClick}
              isLoading={isActionLoading || isSyncing}
              disabled={offline}
              className="text-xs py-1.5 gap-1"
              {...(offline ? { title: t('common.offline') } : {})}
            >
              <Icon name="RefreshCw" size={13} />
              <span>{t('settings.integrationCard.syncNow')}</span>
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleSyncClick}
            isLoading={isActionLoading}
            disabled={readOnly || offline}
            className="text-xs py-1.5"
            {...(offline ? { title: t('common.offline') } : {})}
          >
            <Icon name="Plug" size={13} />
            <span>{t('settings.integrationCard.reconnect')}</span>
          </Button>
        )}
      </div>

      {/* Disconnect confirmation dialog */}
      <Dialog
        isOpen={showConfirmDisconnect}
        onClose={() => setShowConfirmDisconnect(false)}
        title={t('settings.integrationCard.confirmTitle')}
      >
        <div className="space-y-4 text-xs">
          <p className="text-[var(--color-text-muted)]">
            {t('settings.integrationCard.confirmMessage', { name: integration.name })}
          </p>
          <p className="text-[var(--color-text-muted)]">
            {t('settings.integrationCard.confirmImpact')}
          </p>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowConfirmDisconnect(false)}
            >
              <Icon name="X" size={13} />
              <span>{t('common.cancel')}</span>
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={isActionLoading}
              onClick={handleDisconnectConfirm}
            >
              <Icon name="Unplug" size={13} />
              <span>{t('settings.integrationCard.disconnect')}</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
};
