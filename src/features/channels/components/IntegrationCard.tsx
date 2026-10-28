import React, { useState } from 'react';
import type { IntegrationViewModel } from '../api/mappers';
import { Card, Badge, Button, Dialog } from '@/shared/ui';
import {
  ShoppingBag,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Unplug,
  Database,
} from 'lucide-react';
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
}

export const IntegrationCard: React.FC<IntegrationCardProps> = ({
  integration,
  onSync,
  onDisconnect,
  isSyncing = false,
  readOnly = false,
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
        return <ShoppingBag aria-hidden="true" size={20} className="text-emerald-600" />;
      case 'woocommerce':
        return <ShoppingBag aria-hidden="true" size={20} className="text-purple-600" />;
      case 'custom_webhook':
        return <Database aria-hidden="true" size={20} className="text-indigo-600" />;
    }
  };

  const renderStatusBadge = () => {
    if (integration.status === 'connected') {
      return (
        <Badge variant="success" className="gap-1 text-xs">
          <CheckCircle2 size={12} /> {t('settings.integrationCard.connected')}
        </Badge>
      );
    }
    if (integration.status === INTEGRATION_STATUSES.syncing || isSyncing) {
      return (
        <Badge variant="info" className="gap-1 text-xs">
          <RefreshCw size={12} className="animate-spin" /> {t('settings.integrationCard.syncing')}
        </Badge>
      );
    }
    if (integration.status === INTEGRATION_STATUSES.syncError) {
      return (
        <Badge variant="danger" className="gap-1 text-xs">
          <AlertTriangle size={12} /> {t('settings.integrationCard.syncError')}
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" className="gap-1 text-xs">
        <XCircle size={12} /> {t('settings.integrationCard.disconnected')}
      </Badge>
    );
  };

  return (
    <Card className="p-5 space-y-4 shadow-xs hover:border-[var(--color-border)] transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
            {renderProviderIcon()}
          </div>
          <div>
            <h3 className="font-bold text-sm text-[var(--color-text)] leading-tight">{integration.name}</h3>
            <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
              {t(PROVIDER_LABELS[integration.provider])}
            </p>
          </div>
        </div>
        <div className="shrink-0">{renderStatusBadge()}</div>
      </div>

      {integration.status === INTEGRATION_STATUSES.syncError && (
        <div className="p-3 bg-[var(--color-danger-bg)] border border-red-200 rounded-xl text-xs text-[var(--color-danger-text)] flex items-center gap-2">
          <AlertTriangle size={15} className="text-[var(--color-danger)] shrink-0" />
          <span>{t('settings.integrationCard.syncFailure')}</span>
        </div>
      )}

      <div className="p-3 bg-[var(--color-surface-subtle)]/80 rounded-xl flex items-center justify-between text-xs text-[var(--color-text-muted)] border border-[var(--color-border)]">
        <span className="flex items-center gap-1.5">
          <Clock size={13} className="text-[var(--color-text-subtle)]" />
          <span>{t('settings.integrationCard.lastSync')}</span>
        </span>
        <span className="font-medium text-[var(--color-text)]">
          {integration.lastSyncAt
            ? formatDateTime(integration.lastSyncAt)
            : t('settings.integrationCard.pending')}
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
                disabled={isActionLoading || isSyncing}
                className="text-xs py-1.5 text-red-700 border-red-200 hover:bg-[var(--color-danger-bg)]"
              >
                <Unplug size={13} className="mr-1" />
                <span>{t('settings.integrationCard.disconnect')}</span>
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleSyncClick}
              isLoading={isActionLoading || isSyncing}
              className="text-xs py-1.5 gap-1"
            >
              <RefreshCw size={13} />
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
            disabled={readOnly}
            className="text-xs py-1.5"
          >
            {t('settings.integrationCard.connect')}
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

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowConfirmDisconnect(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={isActionLoading}
              onClick={handleDisconnectConfirm}
            >
              {t('settings.integrationCard.disconnect')}
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
};
