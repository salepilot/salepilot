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
import { Button, Card, Skeleton, ErrorState, Toast, Badge, Tabs, type TabItem } from '@/shared/ui';
import { Plus, Radio, Unplug, UserCheck, LogOut, User as UserIcon } from 'lucide-react';

export const Settings: React.FC = () => {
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
    refetch: refetchChannels,
  } = useChannelsList();

  const {
    data: integrations = [],
    isLoading: isLoadingIntegrations,
    isError: isErrorIntegrations,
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
        setToast({ title: 'Autenticación OAuth completada. Canal verificado exitosamente.', variant: 'success' });
        sessionStorage.removeItem('oauth_state');
      } else {
        setToast({ title: 'Error de seguridad OAuth: El parámetro state no coincide o caducó.', variant: 'danger' });
      }
      // Clean query params from URL
      searchParams.delete('state');
      searchParams.delete('code');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleToggleChannel = async (id: string, newStatus: 'active' | 'inactive') => {
    if (isReadOnly) return;
    try {
      await toggleMutation.mutateAsync({ id, newStatus });
      setToast({ title: `Canal ${newStatus === 'active' ? 'activado' : 'desactivado'} con éxito`, variant: 'success' });
    } catch (err: any) {
      setToast({ title: err?.message || 'Error al actualizar el canal', variant: 'danger' });
    }
  };

  const handleSyncIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await syncMutation.mutateAsync(id);
      setToast({ title: 'Sincronización completada', variant: 'success' });
    } catch (err: any) {
      setToast({ title: err?.message || 'Error durante la sincronización', variant: 'danger' });
    }
  };

  const handleDisconnectIntegration = async (id: string) => {
    if (isReadOnly) return;
    try {
      await disconnectMutation.mutateAsync(id);
      setToast({ title: 'Integración desconectada', variant: 'success' });
    } catch (err: any) {
      setToast({ title: err?.message || 'Error al desconectar integración', variant: 'danger' });
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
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
          title="No se pudieron cargar los canales e integraciones"
          description="Ocurrió un error al consultar el servidor. Intenta de nuevo."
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
      label: 'Canales de Atención',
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
              <h3 className="font-bold text-sm text-gray-800">No hay canales conectados</h3>
              <p className="text-xs text-gray-500 max-w-xs mx-auto">
                Conecta tu primer canal de WhatsApp, Instagram o Messenger para comenzar a recibir leads.
              </p>
              {!isReadOnly && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setIsWizardOpen(true)}
                  className="text-xs"
                >
                  Conectar Primer Canal
                </Button>
              )}
            </Card>
          )}
        </div>
      ),
    },
    {
      id: 'integrations',
      label: 'Integraciones de Negocio',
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
              <h3 className="font-bold text-sm text-gray-800">No hay integraciones activas</h3>
              <p className="text-xs text-gray-500">Sincroniza tus catálogos con Shopify, WooCommerce o tu ERP Odoo.</p>
            </Card>
          )}
        </div>
      ),
    },
    {
      id: 'branding',
      label: 'Marca e Identidad Visual',
      content: (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-5 sm:p-6 space-y-5">
            <h2 className="font-bold text-sm text-gray-900 border-b pb-2">Identidad de Marca</h2>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-700">Logotipo de la Empresa</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                disabled={isReadOnly}
                className="w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-primary hover:file:bg-indigo-100 cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-700">Color Primario de Marca</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  disabled={isReadOnly}
                  className="w-12 h-10 rounded-xl border border-gray-200 cursor-pointer p-1 bg-white"
                />
                <span className="text-xs text-gray-500">Personaliza el tono corporativo de la interfaz</span>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-bold text-sm text-gray-900 flex items-center gap-2 border-b pb-2">
              <UserIcon size={16} className="text-primary" />
              <span>Cuenta y Sesión Activa</span>
            </h2>

            <div className="p-3.5 bg-gray-50 rounded-xl flex items-center justify-between">
              <div>
                <p className="font-bold text-xs text-gray-900">{user?.fullName || 'Usuario'}</p>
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
              <span>Cerrar Sesión</span>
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
            <span>Canales e Integraciones</span>
            <Badge variant="info" className="capitalize text-xs">
              {currentRole}
            </Badge>
          </h1>
          <p className="text-xs text-gray-500">
            Conecta tus canales de atención (WhatsApp, Instagram, Web) e integraciones comerciales.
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
            <span>Conectar Canal</span>
          </Button>
        )}
      </div>

      {isReadOnly && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-2 text-xs text-blue-800">
          <UserCheck size={16} className="text-blue-600 shrink-0" />
          <span>Modo Solo Lectura: Tu rol ({currentRole}) permite visualizar el estado de canales pero no modificarlos.</span>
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
          setToast({ title: 'Canal configurado y listo para usar', variant: 'success' });
        }}
      />
    </div>
  );
};
