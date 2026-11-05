import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertBanner, Button, Card, Dialog, ErrorState, Icon, IconButton, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { redirectToProvider } from '@/shared/navigation';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import {
  useConnectMercadoPago,
  useDisconnectPaymentProvider,
  useStorePayments,
  useVerifyPaymentProvider,
  type PaymentProviderId,
  type StorePaymentProvider,
} from '../../api/useStorePayments';
import { PAYMENT_CONNECTED_PARAM, PAYMENT_ERROR_PARAM } from '../../api/storeSettings.constants';
import { ManualPaymentsCard } from './ManualPaymentsCard';
import { ProviderCard } from './ProviderCard';
import { WompiDialog } from './WompiDialog';

interface PaymentsSectionProps {
  /** Solo el rol propietario conecta, verifica o desconecta una pasarela. */
  canManageProviders: boolean;
  /** Propietario o administrador pueden editar los métodos manuales. */
  canEditManual: boolean;
}

const WebhookUrl: React.FC<{ url: string }> = ({ url }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Card className="p-4 space-y-2 min-w-0">
      <p className="text-sm font-semibold text-[var(--color-text)]">{t('storeSettings.payments.webhookTitle')}</p>
      <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.payments.webhookHelp')}</p>
      <div className="flex items-center gap-2 min-w-0">
        <code className="flex-1 min-w-0 truncate rounded-lg bg-[var(--color-surface-subtle)] px-3 py-2 text-xs text-[var(--color-text)]" title={url}>
          {url}
        </code>
        <IconButton
          aria-label={t('storeSettings.payments.webhookCopy')}
          icon={<Icon name={copied ? 'Check' : 'Copy'} size={16} />}
          variant="outline"
          onClick={() => void copy()}
        />
      </div>
      <p role="status" className="text-xs font-medium text-[var(--color-success-text)] min-h-4">
        {copied ? t('storeSettings.payments.webhookCopied') : ''}
      </p>
    </Card>
  );
};

/** Pagos de la tienda: cada negocio cobra con su propia cuenta; el servidor guarda y cifra las credenciales. */
export const PaymentsSection: React.FC<PaymentsSectionProps> = ({ canManageProviders, canEditManual }) => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const { data, isLoading, error, refetch } = useStorePayments();
  const connectMercadoPago = useConnectMercadoPago();
  const verify = useVerifyPaymentProvider();
  const disconnect = useDisconnectPaymentProvider();
  const [isWompiOpen, setIsWompiOpen] = useState(false);
  const [pendingDisconnect, setPendingDisconnect] = useState<PaymentProviderId | null>(null);

  const providerName = (id: PaymentProviderId): string => t(id === 'wompi' ? 'storeSettings.payments.wompi.name' : 'storeSettings.payments.mercadopago.name');

  const confirmDisconnect = async () => {
    if (!pendingDisconnect) return;
    try {
      await disconnect.mutateAsync(pendingDisconnect);
    } catch {
      // El error queda en disconnect.error y se muestra en pantalla.
    } finally {
      setPendingDisconnect(null);
    }
  };

  const startMercadoPago = async () => {
    try {
      redirectToProvider(await connectMercadoPago.mutateAsync());
    } catch {
      // El error queda en connectMercadoPago.error y se muestra en pantalla.
    }
  };

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-4">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-20 w-full rounded-2xl" />
        <div className={RESPONSIVE_GRID.form}>
          <Skeleton className="h-52 w-full rounded-2xl" />
          <Skeleton className="h-52 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title={t('storeSettings.payments.loadError')}
        message={t('storeSettings.payments.loadErrorMessage')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  const byId = (id: PaymentProviderId): StorePaymentProvider | undefined => data.providers.find((provider) => provider.provider === id);
  const wompi = byId('wompi');
  const mercadopago = byId('mercadopago');
  const actionError = connectMercadoPago.error ?? verify.error ?? disconnect.error;
  const returnedError = searchParams.get(PAYMENT_ERROR_PARAM);
  const returnedConnected = searchParams.get(PAYMENT_CONNECTED_PARAM);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[var(--color-text)]">{t('storeSettings.payments.title')}</h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.payments.subtitle')}</p>
      </div>

      {returnedError && <AlertBanner variant="danger" title={t('storeSettings.payments.returnError')} />}
      {returnedConnected && !returnedError && <AlertBanner variant="success" title={t('storeSettings.payments.returnConnected')} />}
      {actionError && (
        <ErrorState title={t('storeSettings.payments.actionError')} message={t('storeSettings.payments.actionErrorMessage')} error={actionError} />
      )}

      <div className={RESPONSIVE_GRID.form}>
        {wompi && (
          <ProviderCard
            provider={wompi}
            icon="CreditCard"
            name={t('storeSettings.payments.wompi.name')}
            description={t('storeSettings.payments.wompi.description')}
            canManage={canManageProviders}
            isVerifying={verify.isPending && verify.variables === 'wompi'}
            onVerify={() => verify.mutate('wompi')}
            onDisconnect={() => setPendingDisconnect('wompi')}
            primaryAction={
              <Button variant={wompi.status === 'not_connected' ? 'primary' : 'outline'} onClick={() => setIsWompiOpen(true)}>
                <Icon name="KeyRound" size={14} />
                <span>{t(wompi.status === 'not_connected' ? 'storeSettings.payments.connect' : 'storeSettings.payments.replaceKeys')}</span>
              </Button>
            }
          />
        )}
        {mercadopago && (
          <ProviderCard
            provider={mercadopago}
            icon="Wallet"
            name={t('storeSettings.payments.mercadopago.name')}
            description={t('storeSettings.payments.mercadopago.description')}
            canManage={canManageProviders}
            isVerifying={verify.isPending && verify.variables === 'mercadopago'}
            onVerify={() => verify.mutate('mercadopago')}
            onDisconnect={() => setPendingDisconnect('mercadopago')}
            primaryAction={
              <Button
                variant={mercadopago.status === 'not_connected' ? 'primary' : 'outline'}
                isLoading={connectMercadoPago.isPending}
                onClick={() => void startMercadoPago()}
              >
                <Icon name="ExternalLink" size={14} />
                <span>{t(mercadopago.status === 'not_connected' ? 'storeSettings.payments.connect' : 'storeSettings.payments.reconnect')}</span>
              </Button>
            }
          />
        )}
      </div>

      <WebhookUrl url={data.webhookUrl} />

      <ManualPaymentsCard manual={data.manualMethods} canEdit={canEditManual} />

      <WompiDialog isOpen={isWompiOpen} onClose={() => setIsWompiOpen(false)} />

      <Dialog
        isOpen={pendingDisconnect !== null}
        onClose={() => setPendingDisconnect(null)}
        title={t('storeSettings.payments.disconnectTitle', { name: pendingDisconnect ? providerName(pendingDisconnect) : '' })}
        description={t('storeSettings.payments.disconnectMessage')}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex gap-2 pt-2">
          <Button variant="danger" className="flex-1" isLoading={disconnect.isPending} onClick={() => void confirmDisconnect()}>
            <Icon name="Unplug" size={16} />
            <span>{t('storeSettings.payments.disconnectConfirm')}</span>
          </Button>
          <Button variant="secondary" className="flex-1" disabled={disconnect.isPending} onClick={() => setPendingDisconnect(null)}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.cancel')}</span>
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
