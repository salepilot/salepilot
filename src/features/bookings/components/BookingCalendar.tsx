import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, ErrorState, Icon, IconButton, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { addDaysToKey, dateKeyOf, formatDayLong, formatMonthDay, formatTime, startOfWeekKey, todayKey, weekKeys } from '@/shared/commerce/bookingTime';
import { BOOKING_STATUS_LABEL } from '@/shared/commerce/bookingLabels';
import { panelPath } from '@/shared/navigation';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import type { Booking } from '../api/bookings.constants';
import { CALENDAR_PAGE_SIZE, useBookingsRange } from '../api/useAgendaData';
import { BookingStatusBadge } from './BookingStatusBadge';

const WEEK_DAYS = 7;
const CANCELLED_LIKE = ['cancelled', 'expired'] as const;

interface BookingCalendarProps {
  /** Lunes de la semana que se muestra (YYYY-MM-DD, hora de Bogotá). */
  weekStart: string;
  onWeekChange: (weekStart: string) => void;
  /** Abre la lista con el mismo rango cuando la semana tiene más reservas de las que caben. */
  onOpenList: (from: string, to: string) => void;
}

/**
 * Calendario por semana: una tarjeta por día con sus reservas en orden de hora. Es la misma lista de la agenda
 * acotada a un rango; no hay otro endpoint. Los días se apilan en móvil y se reparten con las rejillas del sistema.
 */
export const BookingCalendar: React.FC<BookingCalendarProps> = ({ weekStart, onWeekChange, onOpenList }) => {
  const { t } = useTranslation();
  const days = useMemo(() => weekKeys(weekStart), [weekStart]);
  const from = days[0] ?? weekStart;
  const to = days[WEEK_DAYS - 1] ?? weekStart;
  const { data, isLoading, error, refetch } = useBookingsRange(from, to);
  const today = todayKey();

  const byDay = useMemo(() => {
    const grouped = new Map<string, Booking[]>();
    for (const booking of data?.items ?? []) {
      const key = dateKeyOf(booking.startsAt);
      grouped.set(key, [...(grouped.get(key) ?? []), booking]);
    }
    return grouped;
  }, [data]);

  const range = t('bookingsCalendar.weekRange', { from: formatMonthDay(from), to: formatMonthDay(to) });

  return (
    <section aria-label={range} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconButton aria-label={t('bookingsCalendar.prevWeek')} variant="outline" icon={<Icon name="ChevronLeft" size={18} />} onClick={() => onWeekChange(addDaysToKey(weekStart, -WEEK_DAYS))} />
          <p className="min-w-40 text-center text-sm font-semibold text-[var(--color-text)]" aria-live="polite">
            {range}
          </p>
          <IconButton aria-label={t('bookingsCalendar.nextWeek')} variant="outline" icon={<Icon name="ChevronRight" size={18} />} onClick={() => onWeekChange(addDaysToKey(weekStart, WEEK_DAYS))} />
        </div>
        <Button variant="outline" size="sm" onClick={() => onWeekChange(startOfWeekKey(today))}>
          <Icon name="CalendarCheck" size={14} />
          <span>{t('bookingsCalendar.today')}</span>
        </Button>
      </div>

      {isLoading ? (
        <div role="status" aria-busy="true" className={RESPONSIVE_GRID.entity}>
          <span className="sr-only">{t('common.loading')}</span>
          {days.slice(0, 4).map((day) => (
            <Skeleton key={day} className="h-40 w-full rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <ErrorState title={t('bookingsCalendar.loadError')} error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <ol className={RESPONSIVE_GRID.entity}>
            {days.map((day) => {
              const items = byDay.get(day) ?? [];
              const isToday = day === today;
              return (
                <li key={day}>
                  <Card className={`h-full space-y-2 p-3 ${isToday ? 'border-[var(--color-primary)]' : ''}`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-bold capitalize text-[var(--color-text)]" aria-current={isToday ? 'date' : undefined}>
                        {formatDayLong(day)}
                      </h3>
                      <span className="text-xs text-[var(--color-text-muted)]">
                        {t(items.length === 1 ? 'bookingsCalendar.dayCount_one' : 'bookingsCalendar.dayCount_other', { count: items.length })}
                      </span>
                    </div>
                    {items.length === 0 ? (
                      <p className="text-xs text-[var(--color-text-subtle)]">{t('bookingsCalendar.empty')}</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {items.map((booking) => (
                          <li key={booking.id}>
                            <Link
                              to={panelPath.booking(booking.id)}
                              aria-label={t('bookingsCalendar.item', {
                                time: formatTime(booking.startsAt),
                                service: booking.serviceName,
                                customer: booking.contactName,
                                status: t(BOOKING_STATUS_LABEL[booking.status]),
                              })}
                              className={`flex min-h-11 flex-col gap-0.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-2.5 py-1.5 text-xs transition-colors hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                                (CANCELLED_LIKE as readonly string[]).includes(booking.status) ? 'opacity-60' : ''
                              }`}
                            >
                              <span className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[var(--color-text)]">{formatTime(booking.startsAt)}</span>
                                <BookingStatusBadge status={booking.status} />
                              </span>
                              <span className="truncate font-medium text-[var(--color-text)]">{booking.serviceName}</span>
                              <span className="truncate text-[var(--color-text-muted)]">{booking.contactName}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                </li>
              );
            })}
          </ol>
          {data?.hasMore && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-sm text-[var(--color-text-muted)]">
              <p>{t('bookingsCalendar.more', { count: CALENDAR_PAGE_SIZE })}</p>
              <Button variant="outline" size="sm" onClick={() => onOpenList(from, to)}>
                <Icon name="List" size={14} />
                <span>{t('bookingsView.list')}</span>
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
