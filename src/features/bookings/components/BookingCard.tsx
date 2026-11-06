import React from 'react';
import { Card, Icon, IconButton, MoneyText } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { formatWhen } from '@/shared/commerce/bookingTime';
import { BOOKING_PAYMENT_LABEL } from '@/shared/commerce/bookingLabels';
import type { Booking } from '../api/bookings.constants';
import { BookingStatusBadge } from './BookingStatusBadge';

interface BookingCardProps {
  booking: Booking;
  onSelect: (booking: Booking) => void;
}

export const BookingCard: React.FC<BookingCardProps> = ({ booking, onSelect }) => {
  const { t } = useTranslation();
  const label = t('bookings.open', { number: booking.bookingNumber });

  return (
    <Card className="flex h-full flex-col justify-between space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="whitespace-nowrap rounded-md bg-[var(--color-surface-subtle)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--color-text-muted)]">
            {booking.bookingNumber}
          </span>
          <h3 className="mt-1 truncate text-sm font-semibold text-[var(--color-text)]" title={booking.contactName}>
            {booking.contactName}
          </h3>
          <p className="truncate text-xs text-[var(--color-text-muted)]" title={booking.serviceName}>
            {booking.serviceName}
          </p>
          {booking.professionalName && (
            <p className="flex min-w-0 items-center gap-1 text-xs text-[var(--color-text-muted)]">
              <Icon name="UserRound" size={12} className="shrink-0" />
              <span className="truncate">{booking.professionalName}</span>
            </p>
          )}
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>

      <p className="flex items-center gap-2 text-sm capitalize text-[var(--color-text)]">
        <Icon name="CalendarClock" size={16} className="shrink-0 text-[var(--color-primary)]" />
        <span>{formatWhen(booking.startsAt)}</span>
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-2">
        <div className="min-w-0">
          <span className="block text-xs text-[var(--color-text-subtle)]">{t('bookings.columns.total')}</span>
          <MoneyText amount={booking.totalCop} size="md" className="font-bold" />
          {booking.paymentStatus !== 'not_required' && (
            <span className="block text-xs text-[var(--color-text-muted)]">{t(BOOKING_PAYMENT_LABEL[booking.paymentStatus])}</span>
          )}
        </div>
        <IconButton variant="outline" onClick={() => onSelect(booking)} aria-label={label} title={label}>
          <Icon name="Eye" size={16} />
        </IconButton>
      </div>
    </Card>
  );
};
