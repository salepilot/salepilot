import React from 'react';
import { Badge, Icon } from '@/shared/ui';
import { CreditCard, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { PaymentStatus } from '../api/orders.constants';

type Variant = 'success' | 'warning' | 'danger' | 'neutral';

const STATUS_CONFIG: Record<PaymentStatus, { label: TranslationKey; Icon: React.ElementType; variant: Variant }> = {
  pending: { label: 'ordersUi.payment.pending', Icon: Clock, variant: 'warning' },
  pay_on_delivery: { label: 'ordersUi.payment.pay_on_delivery', Icon: CreditCard, variant: 'warning' },
  authorized: { label: 'ordersUi.payment.authorized', Icon: CreditCard, variant: 'neutral' },
  paid: { label: 'ordersUi.payment.paid', Icon: CheckCircle, variant: 'success' },
  failed: { label: 'ordersUi.payment.failed', Icon: AlertCircle, variant: 'danger' },
  expired: { label: 'ordersUi.payment.expired', Icon: AlertCircle, variant: 'danger' },
  refunded: { label: 'ordersUi.payment.refunded', Icon: AlertCircle, variant: 'danger' },
  partially_refunded: { label: 'ordersUi.payment.partially_refunded', Icon: AlertCircle, variant: 'danger' },
};

export const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const config = STATUS_CONFIG[status];
  const IconComponent = config?.Icon ?? CreditCard;
  return (
    <Badge variant={config?.variant ?? 'neutral'} className="inline-flex items-center gap-1 font-medium">
      <Icon icon={IconComponent} size="xs" aria-hidden="true" />
      <span>{config ? t(config.label) : status}</span>
    </Badge>
  );
};
