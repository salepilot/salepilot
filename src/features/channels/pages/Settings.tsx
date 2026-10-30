/* eslint-disable i18next/no-literal-string */
import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Radio, Unplug, UserCheck } from 'lucide-react';
import { useSession } from '@/shared/session';
import { useTranslation } from '@/shared/i18n';
import { Button, Card, Skeleton, ErrorState, Toast, Tabs, type TabItem } from '@/shared/ui';
import {
  useChannelsList,
  useIntegrationsList,
  useToggleChannel,
  useSyncIntegration,
  useDisconnectIntegration,
} from '../api/useChannels';
import { ChannelCard } from '../components/ChannelCard';
import { IntegrationCard } from '../components/IntegrationCard';
import { ConnectChannelDialog } from '../components/ConnectChannelDialog';
import { CHANNEL_TABS, CONNECT_RESULT_PARAMS } from '../channels.constants';

type SettingsToast = { title: string; variant: 'success' | 'danger' };

const toastFromReturn = (params: URLSearchParams, translate: (key: 'settings.connect.connectedResult' | 'settings.connect.errorResult') => string): SettingsToast | null => {
  if (params.get(CONNECT_RESULT_PARAMS.connected)) return { title: translate('settings.connect.connectedResult'), variant: 'success' };
  if (params.get(CONNECT_RESULT_PARAMS.error)) return { title: translate('settings.connect.errorResult'), variant: 'danger' };
  return null;
};

const getErrorMessage = (error: unknown, fallback: string): string => (error instanceof Error ? error.message : fallback);

export const Settings: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const [isConnectOpen, setIsConnectOpen] = useState(false);
  // Al volver del proveedor (carga completa de la página) el resultado viene en la URL.
  const [toast, setToast] = useState<SettingsToast | null>(() => toastFromReturn(searchParams, t));

  const channelsQuery = useChannelsList();
  const integrationsQuery = useIntegrationsList();
  const { data: channels = [] } = channelsQuery;
  const { data: integrations = [] } = integrationsQuery;
  const { refetch: refetchChannels } = channelsQuery;

  const toggleMutation = useToggleChannel();
  const syncMutation = useSyncIntegration();
  const disconnectMutation = useDisconnectIntegration();

  // Sin rol conocido no se concede nada: solo owner y admin pueden modificar.
  const currentRole = user?.role;
  const isReadOnly = currentRole !== 'owner' && currentRole !== 'admin';

  // Se limpian los parámetros de retorno y, si se conectó un canal, se actualiza la lista.
  useEffect(() => {
    const connectedId = searchParams.get(CONNECT_RESULT_PARAMS.connected);
    const errorCode = searchParams.get(CONNECT_RESULT_PARAMS.error);
    if (!connectedId && !errorCode) return;
    if (connectedId) void refetchChannels();
    const cleaned = new URLSearchParams(searchParams);
    cleaned.delete(CONNECT_RESULT_PARAMS.connected);
    cleaned.delete(CONNECT_RESULT_PARAMS.error);
    setSearchParams(cleaned, { replace: true });
  }, [searchParams, setSearchParams, refetchChannels]);

  useEffect(() => {
    if (!channelsQuery.isLoading && !integrationsQuery.isLoading) h1Ref.current?.focus();
  }, [channelsQuery.isLoading, integrationsQuery.isLoading]);

  const handleToggleChannel = async (id: string, newStatus: 'active' | 'inactive') => {
    if (isReadOnly) return;
    try {
      await toggleMutation.mutateAsync({ id, newStatus });
      setToast({
        title: t('settings.channelToggleSuccess', { status: newStatus === 'active' ? t('common.active') : t('common.inactive') }),
        variant: 'success',
      });
    } catch (error: unknown) {
      setToast({ title: getErrorMessage(error, t('settings.channelToggleError')), variant: 'danger' });
    }
  };

  const handleSyncIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await syncMutation.mutateAsync(id);
      setToast({ title: t('settings.syncSuccess'), variant: 'success' });
    } catch (error: unknown) {
      setToast({ title: getErrorMessage(error, t('settings.syncError')), variant: 'danger' });
    }
  };

  const handleDisconnectIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await disconnectMutation.mutateAsync(id);
      setToast({ title: t('settings.disconnectSuccess'), variant: 'success' });
    } catch (error: unknown) {
      setToast({ title: getErrorMessage(error, t('settings.disconnectError')), variant: 'danger' });
    }
  };

  const heading = (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div>
        <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2 outline-none">
          <span>{t('settings.managementTitle')}</span>
        </h1>
        <p className="text-xs text-[var(--color-text-muted)]">{t('settings.managementSubtitle')}</p>
      </div>

      {!isReadOnly && (
        <Button type="button" variant="primary" onClick={() => setIsConnectOpen(true)} className="w-full sm:w-auto text-xs gap-1.5">
          <Plus aria-hidden="true" size={16} />
          <span>{t('settings.connectChannel')}</span>
        </Button>
      )}
    </div>
  );

  if (channelsQuery.isLoading || integrationsQuery.isLoading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-20" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {heading}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (channelsQuery.isError || integrationsQuery.isError) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <ErrorState
          error={channelsQuery.error ?? integrationsQuery.error}
          title={t('settings.loadError')}
          message={t('settings.loadErrorDesc')}
          onRetry={() => {
            void channelsQuery.refetch();
            void integrationsQuery.refetch();
          }}
        />
      </div>
    );
  }

  const tabsItems: TabItem[] = [
    {
      id: CHANNEL_TABS.channels,
      label: t('settings.tabChannels'),
      content: (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {channels.map((channel) => (
              <ChannelCard
                key={channel.id}
                channel={channel}
                onToggleStatus={(id, status) => void handleToggleChannel(id, status)}
                isUpdating={toggleMutation.isPending}
                readOnly={isReadOnly}
              />
            ))}
          </div>

          {channels.length === 0 && (
            <Card className="p-8 text-center space-y-3">
              <Radio aria-hidden="true" size={32} className="mx-auto text-[var(--color-text-subtle)]" />
              <h2 className="font-bold text-sm text-[var(--color-text)]">{t('settings.noChannelsTitle')}</h2>
              <p className="text-xs text-[var(--color-text-muted)] max-w-xs mx-auto">{t('settings.noChannelsDesc')}</p>
              {!isReadOnly && (
                <Button type="button" variant="primary" size="sm" onClick={() => setIsConnectOpen(true)} className="text-xs">
                  {t('settings.connectFirstChannel')}
                </Button>
              )}
            </Card>
          )}
        </div>
      ),
    },
    {
      id: CHANNEL_TABS.integrations,
      label: t('settings.tabIntegrations'),
      content: (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {integrations.map((integration) => (
              <IntegrationCard
                key={integration.id}
                integration={integration}
                onSync={handleSyncIntegration}
                onDisconnect={handleDisconnectIntegration}
                isSyncing={syncMutation.isPending}
                readOnly={isReadOnly}
              />
            ))}
          </div>

          {integrations.length === 0 && (
            <Card className="p-8 text-center space-y-3">
              <Unplug aria-hidden="true" size={32} className="mx-auto text-[var(--color-text-subtle)]" />
              <h2 className="font-bold text-sm text-[var(--color-text)]">{t('settings.noIntegrationsTitle')}</h2>
              <p className="text-xs text-[var(--color-text-muted)]">{t('settings.noIntegrationsDesc')}</p>
            </Card>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      {toast && <Toast title={toast.title} variant={toast.variant} onClose={() => setToast(null)} />}

      {heading}

      {isReadOnly && (
        <div role="note" className="p-3 bg-[var(--color-info-bg)] border border-[var(--color-info)] rounded-xl flex items-center gap-2 text-xs text-[var(--color-info-text)]">
          <UserCheck aria-hidden="true" size={16} className="shrink-0" />
          <span>{t('settings.readOnlyMode', { role: currentRole ?? t('common.role') })}</span>
        </div>
      )}

      <Tabs items={tabsItems} defaultTabId={CHANNEL_TABS.channels} storageKey="salepilot.ui.channels.active-tab" />

      <ConnectChannelDialog isOpen={isConnectOpen} onClose={() => setIsConnectOpen(false)} />
    </div>
  );
};
