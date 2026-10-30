import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSession } from '@/shared/session';
import { t as translate, useTranslation } from '@/shared/i18n';
import { EmptyState, Skeleton, ErrorState, Tabs, type TabItem, Icon, Button, useToast } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useOnlineStatus } from '@/shared/hooks';
import { can } from '@/shared/permissions';
import { withRequestId } from '@/shared/api/errors';
import type { TranslationKey } from '@/shared/i18n/types';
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
import { CHANNEL_TABS, CHANNEL_TAB_PARAM, CONNECT_RESULT_PARAMS } from '../channels.constants';

const SKELETON_CARDS = 4;

export const Settings: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useSession();
  const { showSuccess, showError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isOnline = useOnlineStatus();

  const [isConnectOpen, setIsConnectOpen] = useState(false);
  const returnToastShown = useRef(false);

  const tabParam = searchParams.get(CHANNEL_TAB_PARAM);
  const activeTab = tabParam === CHANNEL_TABS.integrations ? CHANNEL_TABS.integrations : CHANNEL_TABS.channels;

  /** La pestaña vive en la dirección (compartible, sobrevive a la recarga) sin apilar historial. */
  const selectTab = (id: string) => {
    const next = new URLSearchParams(searchParams);
    if (id === CHANNEL_TABS.channels) next.delete(CHANNEL_TAB_PARAM);
    else next.set(CHANNEL_TAB_PARAM, id);
    setSearchParams(next, { replace: true });
  };

  const channelsQuery = useChannelsList();
  const integrationsQuery = useIntegrationsList();
  const { data: channels = [] } = channelsQuery;
  const { data: integrations = [] } = integrationsQuery;
  const { refetch: refetchChannels } = channelsQuery;

  const toggleMutation = useToggleChannel();
  const syncMutation = useSyncIntegration();
  const disconnectMutation = useDisconnectIntegration();

  // Sin rol conocido no se concede nada: el servidor valida el permiso real.
  const isReadOnly = !can(user?.role, 'channels:write');

  // Se limpian los parámetros de retorno y se avisa del resultado que devolvió el proveedor.
  useEffect(() => {
    const connectedId = searchParams.get(CONNECT_RESULT_PARAMS.connected);
    const errorCode = searchParams.get(CONNECT_RESULT_PARAMS.error);
    if (!connectedId && !errorCode) return;

    if (!returnToastShown.current) {
      returnToastShown.current = true;
      if (connectedId) {
        showSuccess(t('settings.connect.connectedResult'));
        void refetchChannels();
      } else {
        showError(t('settings.connect.errorResult'));
      }
    }

    const cleaned = new URLSearchParams(searchParams);
    cleaned.delete(CONNECT_RESULT_PARAMS.connected);
    cleaned.delete(CONNECT_RESULT_PARAMS.error);
    setSearchParams(cleaned, { replace: true });
  }, [searchParams, setSearchParams, refetchChannels, showSuccess, showError, t]);

  const handleToggleChannel = async (id: string, newStatus: 'active' | 'inactive') => {
    if (isReadOnly) return;
    try {
      await toggleMutation.mutateAsync({ id, newStatus });
      showSuccess(
        t('settings.channelToggleSuccess', {
          status: newStatus === 'active' ? t('common.active') : t('common.inactive'),
        }),
      );
    } catch (error: unknown) {
      showError(withRequestId(t('settings.channelToggleError'), error, t('errors.requestId')));
    }
  };

  const handleSyncIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await syncMutation.mutateAsync(id);
      showSuccess(t('settings.syncSuccess'));
    } catch (error: unknown) {
      showError(withRequestId(t('settings.syncError'), error, t('errors.requestId')));
    }
  };

  const handleDisconnectIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await disconnectMutation.mutateAsync(id);
      showSuccess(t('settings.disconnectSuccess'));
    } catch (error: unknown) {
      showError(withRequestId(t('settings.disconnectError'), error, t('errors.requestId')));
    }
  };

  const heading = (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2 outline-none">
          <Icon name="Cable" size={24} className="text-[var(--color-primary)]" />
          <span>{t('settings.managementTitle')}</span>
        </h1>
        <p className="text-xs text-[var(--color-text-muted)]">{t('settings.managementSubtitle')}</p>
      </div>

      {!isReadOnly && (
        <Button
          type="button"
          variant="primary"
          onClick={() => setIsConnectOpen(true)}
          disabled={!isOnline}
          className="w-full sm:w-auto text-xs gap-1.5"
          {...(!isOnline ? { title: t('common.offline') } : {})}
        >
          <Icon name="Plus" size={16} />
          <span>{t('settings.connectChannel')}</span>
        </Button>
      )}
    </div>
  );

  if (channelsQuery.isLoading || integrationsQuery.isLoading) {
    return (
      <div className="space-y-6 pb-20" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {heading}
        <div className={RESPONSIVE_GRID.entity}>
          {Array.from({ length: SKELETON_CARDS }, (_, index) => (
            <Skeleton key={index} className="h-44 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (channelsQuery.isError || integrationsQuery.isError) {
    return (
      <div className="space-y-6 pb-20">
        {heading}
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
          {channels.length > 0 ? (
            <div className={RESPONSIVE_GRID.entity}>
              {channels.map((channel) => (
                <ChannelCard
                  key={channel.id}
                  channel={channel}
                  onToggleStatus={(id, status) => void handleToggleChannel(id, status)}
                  isUpdating={toggleMutation.isPending && toggleMutation.variables?.id === channel.id}
                  readOnly={isReadOnly}
                  offline={!isOnline}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Icon name="Radio" size={24} />}
              headingLevel="h2"
              title={t('settings.noChannelsTitle')}
              description={t('settings.noChannelsDesc')}
              {...(!isReadOnly
                ? {
                    actionLabel: t('settings.connectFirstChannel'),
                    actionIcon: <Icon name="Plus" size={14} />,
                    onAction: () => setIsConnectOpen(true),
                  }
                : {})}
            />
          )}
        </div>
      ),
    },
    {
      id: CHANNEL_TABS.integrations,
      label: t('settings.tabIntegrations'),
      content: (
        <div className="space-y-4">
          {integrations.length > 0 ? (
            <div className={RESPONSIVE_GRID.entity}>
              {integrations.map((integration) => (
                <IntegrationCard
                  key={integration.id}
                  integration={integration}
                  onSync={handleSyncIntegration}
                  onDisconnect={handleDisconnectIntegration}
                  isSyncing={syncMutation.isPending && syncMutation.variables === integration.id}
                  readOnly={isReadOnly}
                  offline={!isOnline}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Icon name="Unplug" size={24} />}
              headingLevel="h2"
              title={t('settings.noIntegrationsTitle')}
              description={t('settings.noIntegrationsDesc')}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-24">
      {heading}

      {isReadOnly && (
        <div
          role="note"
          className="p-3 bg-[var(--color-info-bg)] border border-[var(--color-info)] rounded-xl flex items-center gap-2 text-xs text-[var(--color-info-text)]"
        >
          <Icon name="UserCheck" size={16} className="shrink-0" />
          <span>{t('settings.readOnlyMode', { role: currentRoleLabel(user?.role) })}</span>
        </div>
      )}

      <Tabs items={tabsItems} activeTabId={activeTab} onChange={selectTab} />

      <ConnectChannelDialog isOpen={isConnectOpen} onClose={() => setIsConnectOpen(false)} />
    </div>
  );
};

const ROLE_LABELS: Record<string, TranslationKey> = {
  owner: 'layout.roles.owner',
  admin: 'layout.roles.admin',
  agent: 'layout.roles.agent',
  manager: 'layout.roles.manager',
  viewer: 'layout.roles.viewer',
};

const currentRoleLabel = (role: string | undefined): string => {
  const key = role ? ROLE_LABELS[role] : undefined;
  return key ? translate(key) : translate('common.role');
};
