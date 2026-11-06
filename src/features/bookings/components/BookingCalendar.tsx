import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, ErrorState, Icon, IconButton, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { addDaysToKey, dateKeyOf, formatDayLong, formatDayNumber, formatHour, formatMonthDay, formatTime, formatWeekday, minutesOfDay, todayKey, weekKeys } from '@/shared/commerce/bookingTime';
import { BOOKING_STATUS_LABEL } from '@/shared/commerce/bookingLabels';
import { panelPath } from '@/shared/navigation';
import type { Booking } from '../api/bookings.constants';
import { CALENDAR_PAGE_SIZE, useBookingsRange } from '../api/useAgendaData';
import { BookingStatusBadge } from './BookingStatusBadge';

const WEEK_DAYS = 7;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

interface BookingCalendarProps {
  /** Lunes de la semana que se muestra (YYYY-MM-DD, hora de Bogotá). */
  weekStart: string;
  selectedDay: string;
  onWeekChange: (weekStart: string) => void;
  onDayChange: (day: string) => void;
  onToday: () => void;
  /** Abre la lista con el mismo rango cuando la semana tiene más reservas de las que caben. */
  onOpenList: (from: string, to: string) => void;
}

const CalendarBookingLink: React.FC<{ booking: Booking }> = ({ booking }) => {
  const { t } = useTranslation();
  const isCancelled = booking.status === 'cancelled' || booking.status === 'expired';
  const time = t('bookingsCalendar.timeRange', { from: formatTime(booking.startsAt), to: formatTime(booking.endsAt) });

  return (
    <Link
      to={panelPath.booking(booking.id)}
      aria-label={t('bookingsCalendar.item', {
        time,
        service: booking.serviceName,
        customer: booking.contactName,
        status: t(BOOKING_STATUS_LABEL[booking.status]),
      })}
      className={`flex min-h-11 flex-col items-start gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-left transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
        isCancelled ? 'opacity-60' : ''
      }`}
    >
      <div className="flex w-full min-w-0 items-start justify-between gap-1 xl:flex-col xl:items-start 2xl:flex-row">
        <span className="line-clamp-2 min-w-0 text-xs font-semibold text-[var(--color-text)]" title={booking.contactName}>
          {booking.contactName}
        </span>
        <BookingStatusBadge status={booking.status} />
      </div>
      <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-[var(--color-text)]">
        <Icon name="CalendarClock" size={14} className="shrink-0 text-[var(--color-primary)]" />
        <span className="line-clamp-2">{time}</span>
      </span>
      <span className="flex min-w-0 items-start gap-1.5 text-xs text-[var(--color-text-muted)]" title={booking.serviceName}>
        <Icon name="ConciergeBell" size={14} className="mt-0.5 shrink-0" />
        <span className="line-clamp-2">{booking.serviceName}</span>
      </span>
    </Link>
  );
};

/**
 * Calendario semanal: retícula de siete días en pantallas amplias y selección de día con agenda cronológica en espacios menores.
 * Consulta el mismo rango de reservas que la lista, sin inventar horarios ni disponibilidad.
 */
export const BookingCalendar: React.FC<BookingCalendarProps> = ({ weekStart, selectedDay, onWeekChange, onDayChange, onToday, onOpenList }) => {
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
    for (const [day, bookings] of grouped) {
      grouped.set(day, [...bookings].sort((first, second) => first.startsAt.localeCompare(second.startsAt)));
    }
    return grouped;
  }, [data]);

  const byDayHour = useMemo(() => {
    const grouped = new Map<string, Booking[]>();
    for (const booking of data?.items ?? []) {
      const key = `${dateKeyOf(booking.startsAt)}:${Math.floor(minutesOfDay(booking.startsAt) / 60)}`;
      grouped.set(key, [...(grouped.get(key) ?? []), booking]);
    }
    return grouped;
  }, [data]);

  const range = t('bookingsCalendar.weekRange', { from: formatMonthDay(from), to: formatMonthDay(to) });
  const selectedBookings = byDay.get(selectedDay) ?? [];

  return (
    <section aria-label={range} className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-2 p-2">
        <div className="flex min-h-11 items-center gap-1">
          <IconButton
            aria-label={t('bookingsCalendar.prevWeek')}
            variant="outline"
            icon={<Icon name="ChevronLeft" size={18} />}
            onClick={() => onWeekChange(addDaysToKey(weekStart, -WEEK_DAYS))}
          />
          <p className="flex min-w-0 items-center justify-center gap-1 px-1 text-center text-xs font-semibold text-[var(--color-text)] sm:min-w-36 sm:px-2 sm:text-sm" aria-live="polite">
            <Icon name="CalendarDays" size={14} className="shrink-0 text-[var(--color-primary)]" />
            {range}
          </p>
          <IconButton
            aria-label={t('bookingsCalendar.nextWeek')}
            variant="outline"
            icon={<Icon name="ChevronRight" size={18} />}
            onClick={() => onWeekChange(addDaysToKey(weekStart, WEEK_DAYS))}
          />
        </div>
        <Button variant="outline" size="sm" onClick={onToday} className="min-h-11">
          <Icon name="CalendarCheck" size={14} />
          <span>{t('bookingsCalendar.today')}</span>
        </Button>
      </Card>

      {isLoading ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          <div className="space-y-3 2xl:hidden">
            <Skeleton className="h-14 w-full rounded-2xl" />
            <Skeleton className="h-52 w-full rounded-2xl" />
          </div>
          <div className="hidden overflow-hidden rounded-2xl border border-[var(--color-border)] 2xl:block">
            <div className="grid grid-cols-8">
              <Skeleton className="h-20 rounded-none" />
              {days.map((day) => <Skeleton key={day} className="h-20 rounded-none" />)}
              {HOURS.map((hour) => (
                <React.Fragment key={hour}>
                  <Skeleton className="h-12 rounded-none" />
                  {days.map((day) => <Skeleton key={`${hour}-${day}`} className="h-12 rounded-none" />)}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      ) : error ? (
        <ErrorState title={t('bookingsCalendar.loadError')} error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="space-y-3 2xl:hidden">
            <div role="group" aria-label={range} className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const items = byDay.get(day) ?? [];
                const isSelected = day === selectedDay;
                const dayCount = t(items.length === 1 ? 'bookingsCalendar.dayCount_one' : 'bookingsCalendar.dayCount_other', { count: items.length });
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={isSelected}
                    aria-current={day === today ? 'date' : undefined}
                    aria-label={t('bookingsCalendar.daySummary', { day: formatDayLong(day), count: dayCount })}
                    onClick={() => onDayChange(day)}
                    className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                      isSelected
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                        : day === today
                          ? 'border-[var(--color-primary)] bg-[var(--color-surface)] text-[var(--color-text)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
                    }`}
                  >
                    <span className="font-medium capitalize">{formatWeekday(day)}</span>
                    <span className="text-base font-bold">{formatDayNumber(day)}</span>
                    <span className="text-[10px]">{items.length}</span>
                  </button>
                );
              })}
            </div>

            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold capitalize text-[var(--color-text)]" aria-live="polite">
                  {formatDayLong(selectedDay)}
                </h3>
                <span className="text-xs text-[var(--color-text-muted)]">
                  {t(selectedBookings.length === 1 ? 'bookingsCalendar.dayCount_one' : 'bookingsCalendar.dayCount_other', { count: selectedBookings.length })}
                </span>
              </div>
              {selectedBookings.length === 0 ? (
                <p className="rounded-xl bg-[var(--color-surface-subtle)] p-3 text-sm text-[var(--color-text-muted)]">{t('bookingsCalendar.empty')}</p>
              ) : (
                <ul className="space-y-2">
                  {selectedBookings.map((booking) => (
                    <li key={booking.id}>
                      <CalendarBookingLink booking={booking} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] 2xl:block">
            <div className="grid grid-cols-8 divide-x divide-[var(--color-border)] border-b border-[var(--color-border)]">
              <div aria-hidden="true" />
              {days.map((day) => {
                const items = byDay.get(day) ?? [];
                const isToday = day === today;
                return (
                  <div key={day} className={`flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 p-2 text-center ${isToday ? 'bg-[var(--color-surface-subtle)]' : ''}`}>
                    <h3 className="text-xs font-medium capitalize text-[var(--color-text-muted)]">{formatWeekday(day)}</h3>
                    <p className={`text-lg font-bold ${isToday ? 'text-[var(--color-primary)]' : 'text-[var(--color-text)]'}`} aria-current={isToday ? 'date' : undefined}>
                      {formatDayNumber(day)}
                    </p>
                    <span className="text-[10px] text-[var(--color-text-muted)]">
                      {t(items.length === 1 ? 'bookingsCalendar.dayCount_one' : 'bookingsCalendar.dayCount_other', { count: items.length })}
                    </span>
                  </div>
                );
              })}
            </div>
            <ol aria-label={range}>
              {HOURS.map((hour) => (
                <li key={hour} className="grid grid-cols-8 border-b border-[var(--color-border-subtle)] last:border-b-0">
                  <div className="flex min-h-12 items-start justify-end px-2 py-1 text-[10px] text-[var(--color-text-muted)]">
                    <time>{formatHour(hour)}</time>
                  </div>
                  {days.map((day) => (
                    <div key={day} className="min-h-12 min-w-0 border-l border-[var(--color-border-subtle)] p-1">
                      <ul className="space-y-1">
                        {(byDayHour.get(`${day}:${hour}`) ?? []).map((booking) => (
                          <li key={booking.id}>
                            <CalendarBookingLink booking={booking} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </li>
              ))}
            </ol>
          </div>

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
