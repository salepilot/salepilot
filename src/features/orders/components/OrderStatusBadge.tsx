import React from 'react';
import { Badge } from '@/shared/ui';
import { AlertCircle, CheckCircle, Package, Truck, XCircle, RotateCcw, Clock } from 'lucide-react';

const STATUS_CONFIG: Record<
  string,
  { label: string; icon: React.ReactNode; variant: 'primary' | 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  pending: { label: 'Pendiente', icon: <Clock size={12} />, variant: 'warning' },
  pending_confirmation: { label: 'Pendiente', icon: <Clock size={12} />, variant: 'warning' },
  confirmed: { label: 'Confirmado', icon: <CheckCircle size={12} />, variant: 'primary' },
  preparing: { label: 'En preparación', icon: <Package size={12} />, variant: 'neutral' },
  shipped: { label: 'Enviado', icon: <Truck size={12} />, variant: 'primary' },
  delivered: { label: 'Entregado', icon: <CheckCircle size={12} />, variant: 'success' },
  cancelled: { label: 'Cancelado', icon: <XCircle size={12} />, variant: 'danger' },
  returned: { label: 'Reembolsado / Devuelto', icon: <RotateCcw size={12} />, variant: 'danger' },
};

export const OrderStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const config = STATUS_CONFIG[status] || {
    label: status,
    icon: <AlertCircle size={12} />,
    variant: 'neutral',
  };
  return (
    <Badge variant={config.variant} className="inline-flex items-center gap-1 font-medium">
      {config.icon}
      <span>{config.label}</span>
    </Badge>
  );
};
