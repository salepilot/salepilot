import React from 'react';
import { Badge, Icon, type IconName } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { BOOKING_STATUS_LABEL } from '@/shared/commerce/bookingLabels';
import type { BookingStatus } from '../api/bookings.constants';

type Variant = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

const STATUS_CONFIG: Record<BookingStatus, { icon: IconName; variant: Variant }> = {
  pending_payment: { icon: 'Clock', variant: 'warning' },
  pending_confirmation: { icon: 'CircleAlert', variant: 'warning' },
  confirmed: { icon: 'CircleCheck', variant: 'primary' },
  completed: { icon: 'CircleCheck', variant: 'success' },
  no_show: { icon: 'UserX', variant: 'danger' },
  cancelled: { icon: 'CircleX', variant: 'danger' },
  expired: { icon: 'Hourglass', variant: 'neutral' },
};

/** El estado se comunica con texto e icono, no solo con color. */
export const BookingStatusBadge: React.FC<{ status: BookingStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const config = STATUS_CONFIG[status];
  return (
    <Badge variant={config.variant} className="inline-flex items-center gap-1 font-medium">
      <Icon name={config.icon} size={12} />
      <span>{t(BOOKING_STATUS_LABEL[status])}</span>
    </Badge>
  );
};
