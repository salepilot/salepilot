import React from 'react';
import type { ChannelViewModel } from '../api/mappers';
import { Card, Badge, Switch, Button } from '@/shared/ui';
import { MessageSquare, Instagram, Facebook, Globe, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

interface ChannelCardProps {
  channel: ChannelViewModel;
  onToggleStatus: (id: string, newStatus: 'active' | 'inactive') => void;
  onConfigure?: (channel: ChannelViewModel) => void;
  isUpdating?: boolean;
  readOnly?: boolean;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  onToggleStatus,
  onConfigure,
  isUpdating = false,
  readOnly = false,
}) => {
  const renderIcon = () => {
    switch (channel.type) {
      case 'whatsapp':
        return <MessageSquare size={20} className="text-green-600" />;
      case 'instagram':
        return <Instagram size={20} className="text-pink-600" />;
      case 'messenger':
        return <Facebook size={20} className="text-blue-600" />;
      case 'web_chat':
        return <Globe size={20} className="text-indigo-600" />;
      default:
        return <MessageSquare size={20} className="text-gray-600" />;
    }
  };

  const renderStatusBadge = () => {
    if (channel.status === 'active') {
      return (
        <Badge variant="success" className="gap-1 text-xs">
          <CheckCircle2 size={12} /> Conectado
        </Badge>
      );
    }
    if ((channel as any).statusRaw === 'needs_attention') {
      return (
        <Badge variant="warning" className="gap-1 text-xs">
          <AlertTriangle size={12} /> Requiere Atención
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" className="gap-1 text-xs">
        <XCircle size={12} /> Desconectado
      </Badge>
    );
  };

  const maskedAccount = channel.phoneNumber
    ? `•••• •••• ${channel.phoneNumber.slice(-4)}`
    : `@${channel.name.toLowerCase().replace(/\s+/g, '_')}_oficial`;

  return (
    <Card className="p-5 space-y-4 hover:border-gray-300 transition-all shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-center shrink-0">
            {renderIcon()}
          </div>
          <div>
            <h3 className="font-bold text-sm text-gray-900 leading-tight">{channel.name}</h3>
            <p className="text-xs font-mono text-gray-500">{maskedAccount}</p>
          </div>
        </div>

        <div className="shrink-0">{renderStatusBadge()}</div>
      </div>

      <div className="p-3 bg-gray-50/80 rounded-xl flex items-center justify-between text-xs text-gray-600 border border-gray-100">
        <span>Última sincronización:</span>
        <span className="font-medium text-gray-800">
          {channel.lastSyncAt ? new Date(channel.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Nunca'}
        </span>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-gray-100 gap-3">
        <div className="flex items-center gap-2">
          <Switch
            checked={channel.status === 'active'}
            onChange={(checked) => onToggleStatus(channel.id, checked ? 'active' : 'inactive')}
            disabled={readOnly || isUpdating}
            aria-label={`Activar o desactivar canal ${channel.name}`}
          />
          <span className="text-xs text-gray-500 font-medium">
            {channel.status === 'active' ? 'Canal Activo' : 'Inactivo'}
          </span>
        </div>

        {onConfigure && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onConfigure(channel)}
            className="text-xs py-1.5"
          >
            Configurar
          </Button>
        )}
      </div>
    </Card>
  );
};
