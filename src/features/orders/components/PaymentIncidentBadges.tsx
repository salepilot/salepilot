import React from 'react';
import { Badge, Icon, type IconName } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { PaymentIncidentKind, PaymentIncidentStatus } from '../api/payments.constants';

type Variant = 'danger' | 'warning' | 'info' | 'success' | 'neutral';

const KIND: Record<PaymentIncidentKind, { label: TranslationKey; icon: IconName; variant: Variant }> = {
  paid_on_cancelled: { label: 'paymentIncidents.kind.paid_on_cancelled', icon: 'CircleAlert', variant: 'danger' },
  duplicate_payment: { label: 'paymentIncidents.kind.duplicate_payment', icon: 'Copy', variant: 'danger' },
  amount_mismatch: { label: 'paymentIncidents.kind.amount_mismatch', icon: 'TriangleAlert', variant: 'warning' },
  unconfirmed: { label: 'paymentIncidents.kind.unconfirmed', icon: 'Search', variant: 'warning' },
};

const STATUS: Record<PaymentIncidentStatus, { label: TranslationKey; icon: IconName; variant: Variant }> = {
  open: { label: 'paymentIncidents.status.open', icon: 'CircleAlert', variant: 'danger' },
  refund_requested: { label: 'paymentIncidents.status.refund_requested', icon: 'Clock', variant: 'warning' },
  resolved: { label: 'paymentIncidents.status.resolved', icon: 'CircleCheck', variant: 'success' },
};

/** Una señal por insignia: el tipo dice qué pasó; el estado, en qué va. Icono y texto, nunca solo color. */
export const PaymentIncidentKindBadge: React.FC<{ kind: PaymentIncidentKind }> = ({ kind }) => {
  const { t } = useTranslation();
  const config = KIND[kind];
  return (
    <Badge variant={config.variant} className="inline-flex items-center gap-1 font-medium">
      <Icon name={config.icon} size={12} />
      <span>{t(config.label)}</span>
    </Badge>
  );
};

export const PaymentIncidentStatusBadge: React.FC<{ status: PaymentIncidentStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const config = STATUS[status];
  return (
    <Badge variant={config.variant} className="inline-flex items-center gap-1 font-medium">
      <Icon name={config.icon} size={12} />
      <span>{t(config.label)}</span>
    </Badge>
  );
};
