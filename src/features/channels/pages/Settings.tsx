import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSession } from '@/shared/session';
import { t as translate, useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { AlertBanner, EmptyState, LinkButton, Skeleton, ErrorState, Tabs, ListToolbar, type TabItem, Icon, Button, PlanGateModal, useToast, ViewModeToggle, PageHeader } from '@/shared/ui';
import { useLimit } from '@/shared/entitlements';
import { ApiError } from '@/shared/api';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useGridDensity, useOnlineStatus } from '@/shared/hooks';
import { can } from '@/shared/permissions';
import { withRequestId } from '@/shared/api/errors';
import type { TranslationKey } from '@/shared/i18n/types';
import {
  useChannelsList,
  useIntegrationsList,
  useToggleChannel,
  useSyncIntegration,
  useDisconnectIntegration,
  useConnectChannel,
  useDeleteChannel,
} from '../api/useChannels';
import { ChannelCard } from '../components/ChannelCard';
import { EditCredentialsDialog } from '../components/EditCredentialsDialog';
import { EditWebhookDialog } from '../components/EditWebhookDialog';
import { IntegrationCard } from '../components/IntegrationCard';
import type { ChannelViewModel } from '../api/mappers';
import {
  CHANNEL_LIMIT_KEY,
  CHANNEL_TABS,
  CHANNEL_TAB_PARAM,
  CONNECTOR_LIMIT_KEY,
  CONNECT_ERROR_MESSAGES,
  CONNECT_RESULT_PARAMS,
  INTEGRATION_GROUP_LABELS,
  INTEGRATION_GROUP_ORDER,
  PROVIDER_GROUP,
  connectErrorCodeSchema,
  redirectToProvider,
} from '../channels.constants';

const SKELETON_CARDS = 4;

export const Settings: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSession();
  const { showSuccess, showError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isOnline = useOnlineStatus();
  const channelsDensity = useGridDensity('channels');
  const integrationsDensity = useGridDensity('integrations');

  const [isPlanGateOpen, setIsPlanGateOpen] = useState(false);
  const [editingWebhookId, setEditingWebhookId] = useState<string | null>(null);
  const [editingCredentialsId, setEditingCredentialsId] = useState<string | null>(null);
  /** Tras volver del proveedor se indica qué sigue; se descarta con la X y no se guarda. */
  const [showNextSteps, setShowNextSteps] = useState(
    () => searchParams.has(CONNECT_RESULT_PARAMS.connected) && searchParams.get(CHANNEL_TAB_PARAM) !== CHANNEL_TABS.integrations,
  );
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
  const { refetch: refetchIntegrations } = integrationsQuery;

  const toggleMutation = useToggleChannel();
  const syncMutation = useSyncIntegration();
  const disconnectMutation = useDisconnectIntegration();
  const reconnectMutation = useConnectChannel();
  const deleteMutation = useDeleteChannel();

  // Solo guía: el cupo y el acceso los decide el servidor (402/403).
  const channelLimit = useLimit(CHANNEL_LIMIT_KEY);
  const connectorLimit = useLimit(CONNECTOR_LIMIT_KEY);
  const isIntegrationsTab = activeTab === CHANNEL_TABS.integrations;
  const activeLimit = isIntegrationsTab ? connectorLimit : channelLimit;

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
        showSuccess(t(activeTab === CHANNEL_TABS.integrations ? 'settings.connect.connectedIntegrationResult' : 'settings.connect.connectedResult'));
        void refetchChannels();
        void refetchIntegrations();
      } else {
        const parsed = connectErrorCodeSchema.safeParse(errorCode);
        showError(t(parsed.success ? CONNECT_ERROR_MESSAGES[parsed.data] : 'settings.connect.errorResult'));
      }
    }

    const cleaned = new URLSearchParams(searchParams);
    cleaned.delete(CONNECT_RESULT_PARAMS.connected);
    cleaned.delete(CONNECT_RESULT_PARAMS.error);
    setSearchParams(cleaned, { replace: true });
  }, [searchParams, setSearchParams, refetchChannels, refetchIntegrations, activeTab, showSuccess, showError, t]);

  /** El rol sin permiso (403) se explica aparte; el resto lleva el id de solicitud para soporte. */
  const failureMessage = (fallback: string, error: unknown): string =>
    error instanceof ApiError && error.status === 403
      ? withRequestId(t('settings.noPermission'), error, t('errors.requestId'))
      : withRequestId(fallback, error, t('errors.requestId'));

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
      showError(failureMessage(t('settings.channelToggleError'), error));
    }
  };

  const handleDeleteChannel = async (id: string) => {
    if (isReadOnly) return;
    try {
      await deleteMutation.mutateAsync(id);
      showSuccess(t('settings.channelDeleteSuccess'));
    } catch (error: unknown) {
      showError(failureMessage(t('settings.channelDeleteError'), error));
    }
  };

  /** Renueva la autorización del canal con el proveedor; no crea otro ni gasta cupo. */
  const handleReconnectChannel = async (channel: ChannelViewModel) => {
    if (isReadOnly) return;
    try {
      const authorizationUrl = await reconnectMutation.mutateAsync({
        type: channel.type,
        name: channel.name,
        reconnectChannelId: channel.id,
      });
      redirectToProvider(authorizationUrl);
    } catch (error: unknown) {
      showError(failureMessage(t('settings.connect.error'), error));
    }
  };

  /** Con el cupo agotado se invita a mejorar el plan en lugar de abrir un alta que fallaría. */
  const handleConnectClick = () => {
    if (activeLimit?.isExceeded) {
      setIsPlanGateOpen(true);
      return;
    }
    navigate(panelPath.channelsConnect() + (isIntegrationsTab ? `?${CHANNEL_TAB_PARAM}=${CHANNEL_TABS.integrations}` : ''));
  };

  const handleSyncIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await syncMutation.mutateAsync(id);
      showSuccess(t('settings.syncSuccess'));
    } catch (error: unknown) {
      showError(failureMessage(t('settings.syncError'), error));
    }
  };

  const handleDisconnectIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await disconnectMutation.mutateAsync(id);
      showSuccess(t('settings.disconnectSuccess'));
    } catch (error: unknown) {
      showError(failureMessage(t('settings.disconnectError'), error));
    }
  };

  const heading = (
    <PageHeader
      title={t('settings.managementTitle')}
      description={
        <>
          {t('settings.managementSubtitle')}
          {activeLimit && (
            <span className="mt-1 block font-medium">
              {t(isIntegrationsTab ? 'settings.usage.connectors' : 'settings.usage.channels', {
                used: activeLimit.used,
                limit: activeLimit.limit,
              })}
            </span>
          )}
        </>
      }
      actions={
        !isReadOnly && (
          <Button
            type="button"
            variant="primary"
            onClick={handleConnectClick}
            disabled={!isOnline}
            className="w-full sm:w-auto text-xs gap-1.5"
            {...(!isOnline ? { title: t('common.offline') } : {})}
          >
            <Icon name="Plus" size={16} />
            <span>{t(isIntegrationsTab ? 'settings.connectIntegration' : 'settings.connectChannel')}</span>
          </Button>
        )
      }
    />
  );

  if (channelsQuery.isLoading || integrationsQuery.isLoading) {
    return (
      <div className="space-y-6 pb-20">
        {heading}
        <div role="status" aria-busy="true" className="space-y-6">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="h-11 w-full rounded-xl sm:w-80" />
          <ListToolbar isLoading summary="" />
          <div className={RESPONSIVE_GRID.entity}>
            {Array.from({ length: SKELETON_CARDS }, (_, index) => (
              <Skeleton key={index} className="h-44 w-full rounded-2xl" />
            ))}
          </div>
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
          {channels.length > 0 && (
            <ListToolbar summary={t(channels.length === 1 ? 'settings.channelsShowing_one' : 'settings.channelsShowing_other', { count: channels.length })}>
              <ViewModeToggle density={channelsDensity} />
            </ListToolbar>
          )}
          {channels.length > 0 ? (
            <div className={channelsDensity.gridClass(RESPONSIVE_GRID.entity)}>
              {channels.map((channel) => (
                <ChannelCard
                  key={channel.id}
                  channel={channel}
                  onToggleStatus={(id, status) => void handleToggleChannel(id, status)}
                  onReconnect={(target) => void handleReconnectChannel(target)}
                  onDelete={(id) => void handleDeleteChannel(id)}
                  isUpdating={
                    (toggleMutation.isPending && toggleMutation.variables?.id === channel.id) ||
                    (deleteMutation.isPending && deleteMutation.variables === channel.id) ||
                    (reconnectMutation.isPending && reconnectMutation.variables?.reconnectChannelId === channel.id)
                  }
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
                    onAction: handleConnectClick,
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
          {integrations.length > 0 && (
            <ListToolbar summary={t(integrations.length === 1 ? 'settings.integrationsShowing_one' : 'settings.integrationsShowing_other', { count: integrations.length })}>
              <ViewModeToggle density={integrationsDensity} />
            </ListToolbar>
          )}
          {integrations.length > 0 ? (
            <div className="space-y-6">
              {INTEGRATION_GROUP_ORDER.map((group) => {
                const items = integrations.filter((integration) => PROVIDER_GROUP[integration.provider] === group);
                if (items.length === 0) return null;
                return (
                  <section key={group} aria-labelledby={`integrations-${group}`} className="space-y-3">
                    <h2 id={`integrations-${group}`} className="text-sm font-semibold text-[var(--color-text)]">
                      {t(INTEGRATION_GROUP_LABELS[group])}
                    </h2>
                    <div className={integrationsDensity.gridClass(RESPONSIVE_GRID.entity)}>
                      {items.map((integration) => (
                        <IntegrationCard
                          key={integration.id}
                          integration={integration}
                          onSync={handleSyncIntegration}
                          onDisconnect={handleDisconnectIntegration}
                          isSyncing={syncMutation.isPending && syncMutation.variables === integration.id}
                          readOnly={isReadOnly}
                          offline={!isOnline}
                          onEditWebhook={setEditingWebhookId}
                          onEditCredentials={setEditingCredentialsId}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<Icon name="Unplug" size={24} />}
              headingLevel="h2"
              title={t('settings.noIntegrationsTitle')}
              description={t('settings.noIntegrationsDesc')}
              {...(!isReadOnly
                ? {
                    actionLabel: t('settings.connectFirstIntegration'),
                    actionIcon: <Icon name="Plus" size={14} />,
                    onAction: handleConnectClick,
                  }
                : {})}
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

      {showNextSteps && (
        <AlertBanner
          variant="success"
          title={t('settings.nextSteps.title')}
          description={t('settings.nextSteps.description')}
          onDismiss={() => setShowNextSteps(false)}
          dismissLabel={t('settings.nextSteps.dismiss')}
        >
          <LinkButton to={panelPath.bot()} variant="outline" size="sm">
            <Icon name="Bot" size={14} />
            <span>{t('settings.nextSteps.viewBot')}</span>
          </LinkButton>
          <LinkButton to={panelPath.conversations()} variant="outline" size="sm">
            <Icon name="MessageSquare" size={14} />
            <span>{t('settings.nextSteps.viewChats')}</span>
          </LinkButton>
        </AlertBanner>
      )}

      <Tabs items={tabsItems} activeTabId={activeTab} onChange={selectTab} />

      <EditWebhookDialog
        integration={integrations.find((integration) => integration.id === editingWebhookId) ?? null}
        onClose={() => setEditingWebhookId(null)}
      />

      <EditCredentialsDialog
        integration={integrations.find((integration) => integration.id === editingCredentialsId) ?? null}
        onClose={() => setEditingCredentialsId(null)}
      />

      <PlanGateModal
        isOpen={isPlanGateOpen}
        onClose={() => setIsPlanGateOpen(false)}
        featureName={t(isIntegrationsTab ? 'settings.gate.connectors' : 'settings.gate.channels')}
      />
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
