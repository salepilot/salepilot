import React from 'react';
import { Badge, Card, Icon, IconButton } from '@/shared/ui';
import type { IconName } from '@/shared/ui/atoms/Icon';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { StorePaymentProvider } from '../../api/useStorePayments';

const STATUS_BADGE: Record<StorePaymentProvider['status'], { variant: 'success' | 'danger' | 'neutral'; label: TranslationKey }> = {
  connected: { variant: 'success', label: 'storeSettings.payments.status.connected' },
  invalid_credentials: { variant: 'danger', label: 'storeSettings.payments.status.invalidCredentials' },
  not_connected: { variant: 'neutral', label: 'storeSettings.payments.status.notConnected' },
};

interface ProviderCardProps {
  provider: StorePaymentProvider;
  icon: IconName;
  name: string;
  description: string;
  /** Acción principal (conectar o reemplazar), ya con icono y texto. */
  primaryAction: React.ReactNode;
  canManage: boolean;
  onVerify: () => void;
  onDisconnect: () => void;
  isVerifying: boolean;
}

/** Tarjeta de una pasarela: estado, cuenta enmascarada y acciones. Nunca muestra llaves ni secretos. */
export const ProviderCard: React.FC<ProviderCardProps> = ({
  provider,
  icon,
  name,
  description,
  primaryAction,
  canManage,
  onVerify,
  onDisconnect,
  isVerifying,
}) => {
  const { t } = useTranslation();
  const badge = STATUS_BADGE[provider.status];
  const isConnected = provider.status !== 'not_connected';
  const titleId = `payments-${provider.provider}`;

  return (
    <Card role="group" aria-labelledby={titleId} className="p-5 space-y-4 min-w-0">
      <div className="flex items-start gap-3">
        <span className="p-2 rounded-lg bg-[var(--color-primary-light)] text-[var(--color-primary)] shrink-0">
          <Icon name={icon} size={20} />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h3 id={titleId} className="text-base font-bold text-[var(--color-text)]">
            {name}
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">{description}</p>
        </div>
        <Badge variant={badge.variant}>{t(badge.label)}</Badge>
      </div>

      {isConnected && (
        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div className="min-w-0">
            <dt className="text-[var(--color-text-muted)]">{t('storeSettings.payments.account')}</dt>
            <dd className="font-semibold text-[var(--color-text)] truncate">{provider.keyHint ?? t('storeSettings.payments.noAccount')}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[var(--color-text-muted)]">{t('storeSettings.payments.mode')}</dt>
            <dd className="font-semibold text-[var(--color-text)]">
              {provider.mode === 'live' ? t('storeSettings.payments.modeLive') : t('storeSettings.payments.modeTest')}
            </dd>
          </div>
          {provider.lastVerifiedAt && (
            <div className="col-span-2 min-w-0">
              <dt className="text-[var(--color-text-muted)]">{t('storeSettings.payments.lastVerified')}</dt>
              <dd className="font-semibold text-[var(--color-text)]">{formatDateTime(provider.lastVerifiedAt)}</dd>
            </div>
          )}
        </dl>
      )}

      {provider.status === 'invalid_credentials' && (
        <p role="alert" className="text-xs font-medium text-[var(--color-danger-text)]">
          {t('storeSettings.payments.invalidHelp')}
        </p>
      )}

      {canManage ? (
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--color-border)]">
          {primaryAction}
          {isConnected && (
            <>
              <IconButton
                aria-label={t('storeSettings.payments.verify', { name })}
                icon={<Icon name="RefreshCw" size={16} />}
                variant="outline"
                isLoading={isVerifying}
                onClick={onVerify}
              />
              <IconButton
                aria-label={t('storeSettings.payments.disconnect', { name })}
                icon={<Icon name="Unplug" size={16} />}
                variant="outline"
                onClick={onDisconnect}
              />
            </>
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--color-text-muted)] pt-1 border-t border-[var(--color-border)]">
          {t('storeSettings.payments.ownerOnly')}
        </p>
      )}
    </Card>
  );
};
