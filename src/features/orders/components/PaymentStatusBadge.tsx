import React from 'react';
import { Badge } from '@/shared/ui';
import { CreditCard, AlertCircle, CheckCircle, Clock } from 'lucide-react';

const STATUS_CONFIG: Record<
  string,
  { label: string; icon: React.ReactNode; variant: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  pending: { label: 'Pendiente de pago', icon: <Clock size={12} />, variant: 'warning' },
  pay_on_delivery: { label: 'Pago contra entrega', icon: <CreditCard size={12} />, variant: 'warning' },
  authorized: { label: 'Autorizado', icon: <CreditCard size={12} />, variant: 'neutral' },
  paid: { label: 'Pagado', icon: <CheckCircle size={12} />, variant: 'success' },
  failed: { label: 'Fallido', icon: <AlertCircle size={12} />, variant: 'danger' },
  expired: { label: 'Expirado', icon: <AlertCircle size={12} />, variant: 'danger' },
  refunded: { label: 'Reembolsado', icon: <AlertCircle size={12} />, variant: 'danger' },
  partially_refunded: { label: 'Parcialmente reembolsado', icon: <AlertCircle size={12} />, variant: 'danger' },
};

export const PaymentStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const config = STATUS_CONFIG[status] || {
    label: status,
    icon: <CreditCard size={12} />,
    variant: 'neutral',
  };
  return (
    <Badge variant={config.variant} className="inline-flex items-center gap-1 font-medium">
      {config.icon}
      <span>{config.label}</span>
    </Badge>
  );
};
