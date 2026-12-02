import React, { useState } from 'react';
import type { IntegrationViewModel } from '../api/mappers';
import { Card, Badge, Button, Dialog, Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { IntegrationProviderIcon } from './IntegrationProviderIcon';
import { LastSyncRow } from './LastSyncRow';
import { INTEGRATION_GROUPS, INTEGRATION_OPTIONS, INTEGRATION_STATUSES, PROVIDER_GROUP, isCredentialProvider } from '../channels.constants';
import type { TranslationKey } from '@/shared/i18n/types';

const PROVIDER_LABELS: Record<IntegrationViewModel['provider'], TranslationKey> = {
  shopify: 'settings.integrationCard.providerShopify',
  woocommerce: 'settings.integrationCard.providerWoo',
  custom_webhook: 'settings.integrationCard.providerWebhook',
  servientrega: 'settings.integrationCard.providerServientrega',
  coordinadora: 'settings.integrationCard.providerCoordinadora',
  interrapidisimo: 'settings.integrationCard.providerInterrapidisimo',
  siigo: 'settings.integrationCard.providerSiigo',
  alegra: 'settings.integrationCard.providerAlegra',
  meta_catalog: 'settings.integrationCard.providerMetaCatalog',
  google_merchant: 'settings.integrationCard.providerGoogleMerchant',
};

const ERROR_MESSAGES: Record<NonNullable<IntegrationViewModel['lastErrorCode']>, TranslationKey> = {
  invalid_credentials: 'settings.integrationCard.errors.invalid_credentials',
  rate_limited: 'settings.integrationCard.errors.rate_limited',
  provider_unavailable: 'settings.integrationCard.errors.provider_unavailable',
};

interface IntegrationCardProps {
  integration: IntegrationViewModel;
  onSync: (id: string) => Promise<void>;
  onDisconnect: (id: string) => Promise<void>;
  isSyncing?: boolean;
  readOnly?: boolean;
  /** Sin conexión no se puede sincronizar, reconectar ni desconectar. */
  offline?: boolean;
  /** Solo webhook propio: abre el cambio de dirección y la rotación del secreto. */
  onEditWebhook?: (id: string) => void;
  /** Solo transportadoras y facturación: abre el reemplazo de las credenciales. */
  onEditCredentials?: (id: string) => void;
}

export const IntegrationCard: React.FC<IntegrationCardProps> = ({
  integration,
  onSync,
  onDisconnect,
  isSyncing = false,
  readOnly = false,
  offline = false,
  onEditWebhook,
  onEditCredentials,
}) => {
  const { t } = useTranslation();
  const [showConfirmDisconnect, setShowConfirmDisconnect] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const tone = INTEGRATION_OPTIONS.find((option) => option.id === integration.provider)?.color ?? '';
  const group = PROVIDER_GROUP[integration.provider];
  const usesCredentials = isCredentialProvider(integration.provider);
  /** Envíos y facturación actúan sobre cada pedido: no hay nada que sincronizar. */
  const canSync = group !== INTEGRATION_GROUPS.shipping && group !== INTEGRATION_GROUPS.invoicing;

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
        <div className={`w-11 h-11 rounded-2xl border border-[var(--color-border)] flex items-center justify-center shrink-0 ${tone}`}>
          <IntegrationProviderIcon provider={integration.provider} />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm text-[var(--color-text)] leading-tight truncate">{integration.name}</h3>
          <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
            {t(PROVIDER_LABELS[integration.provider])}
          </p>
        </div>
      </div>

      <div>{renderStatusBadge()}</div>

      {integration.endpointUrl && (
        <p className="text-xs text-[var(--color-text-muted)] min-w-0">
          <span className="font-semibold">{t('settings.webhook.endpoint')}</span>{' '}
          <span className="block truncate text-[var(--color-text)]" title={integration.endpointUrl}>
            {integration.endpointUrl}
          </span>
        </p>
      )}

      {integration.status === INTEGRATION_STATUSES.syncError && (
        <div className="p-3 bg-[var(--color-danger-bg)] border border-[var(--color-danger)]/20 rounded-xl text-xs text-[var(--color-danger-text)] flex items-center gap-2">
          <Icon name="TriangleAlert" size={15} className="text-[var(--color-danger)] shrink-0" />
          <span>{t(integration.lastErrorCode ? ERROR_MESSAGES[integration.lastErrorCode] : 'settings.integrationCard.syncFailure')}</span>
        </div>
      )}

      {group === INTEGRATION_GROUPS.catalog && (
        <p className="text-xs text-[var(--color-text-muted)]">
          <span className="font-semibold">{t('settings.integrationCard.published')}</span>{' '}
          <span className="text-[var(--color-text)]">
            {integration.publishedProducts === undefined
              ? t('settings.integrationCard.pending')
              : t(integration.publishedProducts === 1 ? 'settings.integrationCard.publishedCount_one' : 'settings.integrationCard.publishedCount_other', {
                  count: integration.publishedProducts,
                })}
          </span>
        </p>
      )}

      {canSync && (
        <LastSyncRow
          label={t('settings.integrationCard.lastSync')}
          emptyLabel={t('settings.integrationCard.pending')}
          value={integration.lastSyncAt}
        />
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        {integration.status === 'connected' ? (
          <>
            {!readOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowConfirmDisconnect(true)}
                aria-label={t('settings.integrationCard.disconnectNamed', { name: integration.name })}
                disabled={isActionLoading || isSyncing || offline}
                className="text-xs py-1.5 text-[var(--color-danger-text)] border-[var(--color-danger)]/30 hover:bg-[var(--color-danger-bg)]"
                {...(offline ? { title: t('common.offline') } : {})}
              >
                <Icon name="Unplug" size={13} />
                <span>{t('settings.integrationCard.disconnect')}</span>
              </Button>
            )}
            {onEditCredentials && usesCredentials && !readOnly && (
              <IconButton
                data-write
                aria-label={t('settings.credentials.edit', { name: integration.name })}
                variant="outline"
                onClick={() => onEditCredentials(integration.id)}
                disabled={offline}
                icon={<Icon name="KeyRound" size={18} />}
              />
            )}
            {onEditWebhook && integration.provider === 'custom_webhook' && !readOnly && (
              <IconButton
                data-write
                aria-label={t('settings.webhook.edit', { name: integration.name })}
                variant="outline"
                onClick={() => onEditWebhook(integration.id)}
                disabled={offline}
                icon={<Icon name="Settings2" size={18} />}
              />
            )}
            {canSync && (
              <IconButton
                data-write
                aria-label={t('settings.integrationCard.syncNow')}
                variant="primary"
                onClick={handleSyncClick}
                isLoading={isActionLoading || isSyncing}
                disabled={readOnly || offline}
                icon={<Icon name="RefreshCw" size={18} />}
              />
            )}
          </>
        ) : usesCredentials ? (
          !readOnly && onEditCredentials && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => onEditCredentials(integration.id)}
              disabled={offline}
              className="text-xs py-1.5"
              {...(offline ? { title: t('common.offline') } : {})}
            >
              <Icon name="KeyRound" size={13} />
              <span>{t('settings.credentials.update')}</span>
            </Button>
          )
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
            <Button type="button" variant="outline" size="sm" onClick={() => setShowConfirmDisconnect(false)}>
              <Icon name="X" size={13} />
              <span>{t('common.cancel')}</span>
            </Button>
            <Button type="button" variant="danger" size="sm" isLoading={isActionLoading} onClick={handleDisconnectConfirm}>
              <Icon name="Unplug" size={13} />
              <span>{t('settings.integrationCard.disconnect')}</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
};
