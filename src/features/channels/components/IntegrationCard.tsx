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
        return <ShoppingBag size={20} className="text-emerald-600" />;
      case 'odoo':
        return <Database size={20} className="text-purple-600" />;
      default:
        return <ShoppingBag size={20} className="text-indigo-600" />;
    }
  };

  const renderStatusBadge = () => {
    if (integration.status === 'connected') {
      return (
        <Badge variant="success" className="gap-1 text-xs">
          <CheckCircle2 size={12} /> Conectado
        </Badge>
      );
    }
    if ((integration as any).statusRaw === 'syncing' || isSyncing) {
      return (
        <Badge variant="info" className="gap-1 text-xs">
          <RefreshCw size={12} className="animate-spin" /> Sincronizando
        </Badge>
      );
    }
    if ((integration as any).statusRaw === 'sync_error') {
      return (
        <Badge variant="danger" className="gap-1 text-xs">
          <AlertTriangle size={12} /> Error Sincro
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" className="gap-1 text-xs">
        <XCircle size={12} /> Desconectado
      </Badge>
    );
  };

  return (
    <Card className="p-5 space-y-4 shadow-xs hover:border-gray-300 transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-center shrink-0">
            {renderProviderIcon()}
          </div>
          <div>
            <h3 className="font-bold text-sm text-gray-900 leading-tight">{integration.name}</h3>
            <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">
              {integration.provider}
            </p>
          </div>
        </div>
        <div className="shrink-0">{renderStatusBadge()}</div>
      </div>

      {(integration as any).statusRaw === 'sync_error' && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center gap-2">
          <AlertTriangle size={15} className="text-red-600 shrink-0" />
          <span>Fallo de sincronización: Revisa las credenciales o vuelve a conectar.</span>
        </div>
      )}

      <div className="p-3 bg-gray-50/80 rounded-xl flex items-center justify-between text-xs text-gray-600 border border-gray-100">
        <span className="flex items-center gap-1.5">
          <Clock size={13} className="text-gray-400" />
          <span>Última Sincronización:</span>
        </span>
        <span className="font-medium text-gray-800">
          {integration.connectedAt
            ? new Date(integration.connectedAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
            : 'Pendiente'}
        </span>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
        {integration.status === 'connected' ? (
          <>
            {!readOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowConfirmDisconnect(true)}
                disabled={isActionLoading || isSyncing}
                className="text-xs py-1.5 text-red-700 border-red-200 hover:bg-red-50"
              >
                <Unplug size={13} className="mr-1" />
                <span>Desconectar</span>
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
              <span>Sincronizar Ahora</span>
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
            Conectar Integración
          </Button>
        )}
      </div>

      {/* Disconnect confirmation dialog */}
      <Dialog
        isOpen={showConfirmDisconnect}
        onClose={() => setShowConfirmDisconnect(false)}
        title="Confirmar Desconexión"
      >
        <div className="space-y-4 text-xs">
          <p className="text-gray-600">
            ¿Estás seguro de que deseas desconectar la integración <strong className="text-gray-900">{integration.name}</strong>?
          </p>
          <p className="text-gray-500">
            Se detendrá la sincronización de inventario y pedidos con este proveedor.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowConfirmDisconnect(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={isActionLoading}
              onClick={handleDisconnectConfirm}
            >
              Desconectar
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
};
