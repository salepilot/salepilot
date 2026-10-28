import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  useChannelsList,
  useIntegrationsList,
  useToggleChannel,
  useSyncIntegration,
  useDisconnectIntegration,
} from '../api/useChannels';
import { ChannelCard } from '../components/ChannelCard';
import { IntegrationCard } from '../components/IntegrationCard';
import { ConnectChannelWizard } from '../components/ConnectChannelWizard';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/shared/theme';
import { useTranslation } from '@/shared/i18n';
import { Button, Card, Skeleton, ErrorState, Toast, Badge, Tabs, type TabItem } from '@/shared/ui';
import { Plus, Radio, Unplug, UserCheck, LogOut, User as UserIcon } from 'lucide-react';

export const Settings: React.FC = () => {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { setPrimaryColor, setLogo } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState('channels');
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [toast, setToast] = useState<{ title: string; variant: 'success' | 'danger' } | null>(null);

  const {
    data: channels = [],
    isLoading: isLoadingChannels,
    isError: isErrorChannels,
    error: channelsError,
    refetch: refetchChannels,
  } = useChannelsList();

  const {
    data: integrations = [],
    isLoading: isLoadingIntegrations,
    isError: isErrorIntegrations,
    error: integrationsError,
    refetch: refetchIntegrations,
  } = useIntegrationsList();

  const toggleMutation = useToggleChannel();
  const syncMutation = useSyncIntegration();
  const disconnectMutation = useDisconnectIntegration();

  const currentRole = user?.role || 'owner';
  const isReadOnly = !['owner', 'admin'].includes(currentRole);

  // Validate OAuth state return parameter if redirected back
  useEffect(() => {
    const oauthState = searchParams.get('state');
    if (oauthState) {
      const savedState = sessionStorage.getItem('oauth_state');
      if (savedState && oauthState === savedState) {
        setToast({ title: t('settings.oauthSuccess'), variant: 'success' });
        sessionStorage.removeItem('oauth_state');
      } else {
        setToast({ title: t('settings.oauthError'), variant: 'danger' });
      }
      // Clean query params from URL
      searchParams.delete('state');
      searchParams.delete('code');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, t]);

  const handleToggleChannel = async (id: string, newStatus: 'active' | 'inactive') => {
    if (isReadOnly) return;
    try {
      await toggleMutation.mutateAsync({ id, newStatus });
      setToast({ 
        title: t('settings.channelToggleSuccess', { status: newStatus === 'active' ? t('common.active') : t('common.inactive') }), 
        variant: 'success' 
      });
    } catch (err: any) {
      setToast({ title: err?.message || t('settings.channelToggleError'), variant: 'danger' });
    }
  };

  const handleSyncIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await syncMutation.mutateAsync(id);
      setToast({ title: t('settings.syncSuccess'), variant: 'success' });
    } catch (err: any) {
      setToast({ title: err?.message || t('settings.syncError'), variant: 'danger' });
    }
  };

  const handleDisconnectIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await disconnectMutation.mutateAsync(id);
      setToast({ title: t('settings.disconnectSuccess'), variant: 'success' });
    } catch (err: any) {
      setToast({ title: err?.message || t('settings.disconnectError'), variant: 'danger' });
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setToast({ title: 'El logo no debe superar los 2MB', variant: 'danger' });
        return;
      }
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        setToast({ title: 'Formato de imagen inválido (solo PNG, JPEG, WebP)', variant: 'danger' });
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => setLogo(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  if (isLoadingChannels || isLoadingIntegrations) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-20 animate-pulse" aria-busy="true">
        <Skeleton className="h-8 w-64 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isErrorChannels || isErrorIntegrations) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <ErrorState
          error={channelsError ?? integrationsError}
          title={t('settings.loadError')}
          message={t('settings.loadErrorDesc')}
          onRetry={() => {
            refetchChannels();
            refetchIntegrations();
          }}
        />
      </div>
    );
  }

  const tabsItems: TabItem[] = [
    {
      id: 'channels',
      label: t('settings.tabChannels'),
      content: (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {channels.map((ch) => (
              <ChannelCard
                key={ch.id}
                channel={ch}
                onToggleStatus={handleToggleChannel}
                onConfigure={() => setIsWizardOpen(true)}
                isUpdating={toggleMutation.isPending}
                readOnly={isReadOnly}
              />
            ))}
          </div>

          {channels.length === 0 && (
            <Card className="p-8 text-center space-y-3">
              <Radio size={32} className="mx-auto text-gray-400" />
              <h3 className="font-bold text-sm text-gray-800">{t('settings.noChannelsTitle')}</h3>
              <p className="text-xs text-gray-500 max-w-xs mx-auto">
                {t('settings.noChannelsDesc')}
              </p>
              {!isReadOnly && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setIsWizardOpen(true)}
                  className="text-xs"
                >
                  {t('settings.connectFirstChannel')}
                </Button>
              )}
            </Card>
          )}
        </div>
      ),
    },
    {
      id: 'integrations',
      label: t('settings.tabIntegrations'),
      content: (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {integrations.map((integ) => (
              <IntegrationCard
                key={integ.id}
                integration={integ}
                onSync={handleSyncIntegration}
                onDisconnect={handleDisconnectIntegration}
                isSyncing={syncMutation.isPending}
                readOnly={isReadOnly}
              />
            ))}
          </div>

          {integrations.length === 0 && (
            <Card className="p-8 text-center space-y-3">
              <Unplug size={32} className="mx-auto text-gray-400" />
              <h3 className="font-bold text-sm text-gray-800">{t('settings.noIntegrationsTitle')}</h3>
              <p className="text-xs text-gray-500">{t('settings.noIntegrationsDesc')}</p>
            </Card>
          )}
        </div>
      ),
    },
    {
      id: 'branding',
      label: t('settings.tabBranding'),
      content: (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-5 sm:p-6 space-y-5">
            <h2 className="font-bold text-sm text-gray-900 border-b pb-2">{t('settings.brandingTitle')}</h2>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-700">{t('settings.companyLogo')}</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                disabled={isReadOnly}
                className="w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-primary hover:file:bg-indigo-100 cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-700">{t('settings.primaryColor')}</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  disabled={isReadOnly}
                  className="w-12 h-10 rounded-xl border border-gray-200 cursor-pointer p-1 bg-white"
                />
                <span className="text-xs text-gray-500">{t('settings.primaryColorDesc')}</span>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-bold text-sm text-gray-900 flex items-center gap-2 border-b pb-2">
              <UserIcon size={16} className="text-primary" />
              <span>{t('settings.accountSection')}</span>
            </h2>

            <div className="p-3.5 bg-gray-50 rounded-xl flex items-center justify-between">
              <div>
                <p className="font-bold text-xs text-gray-900">{user?.fullName || t('common.role')}</p>
                <p className="text-[11px] text-gray-500">{user?.email || 'admin@salepilot.co'}</p>
              </div>
              <Badge variant="info" className="capitalize text-xs">
                {currentRole}
              </Badge>
            </div>

            <Button
              type="button"
              variant="danger"
              fullWidth
              onClick={logout}
              className="text-xs gap-1.5"
            >
              <LogOut size={14} />
              <span>{t('navigation.logout')}</span>
            </Button>
          </Card>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      {toast && (
        <Toast
          title={toast.title}
          variant={toast.variant}
          onClose={() => setToast(null)}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <span>{t('settings.managementTitle')}</span>
            <Badge variant="info" className="capitalize text-xs">
              {currentRole}
            </Badge>
          </h1>
          <p className="text-xs text-gray-500">
            {t('settings.managementSubtitle')}
          </p>
        </div>

        {!isReadOnly && (
          <Button
            type="button"
            variant="primary"
            onClick={() => setIsWizardOpen(true)}
            className="w-full sm:w-auto text-xs gap-1.5"
          >
            <Plus size={16} />
            <span>{t('settings.connectChannel')}</span>
          </Button>
        )}
      </div>

      {isReadOnly && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-2 text-xs text-blue-800">
          <UserCheck size={16} className="text-blue-600 shrink-0" />
          <span>{t('settings.readOnlyMode', { role: currentRole })}</span>
        </div>
      )}

      <Tabs
        items={tabsItems}
        activeTabId={activeTab}
        onChange={setActiveTab}
      />

      {/* Connection Wizard Modal */}
      <ConnectChannelWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onSuccess={() => {
          refetchChannels();
          setToast({ title: t('settings.wizardSuccess'), variant: 'success' });
        }}
      />
    </div>
  );
};
