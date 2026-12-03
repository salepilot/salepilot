import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, ErrorState, Icon, IconButton, Skeleton } from '@/shared/ui';
import { useMediaQuery } from '@/shared/hooks';
import { WIDE_DESKTOP_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { useTranslation, translateKey } from '@/shared/i18n';
import { addDaysToKey, dateKeyOf, formatDayLong, formatDayNumber, formatHour, formatMonthDay, formatTime, formatWeekday, minutesOfDay, todayKey, weekKeys } from '@/shared/commerce/bookingTime';
import { BOOKING_STATUS_LABEL } from '@/shared/commerce/bookingLabels';
import { panelPath } from '@/shared/navigation';
import type { Booking, BookingStatus } from '../api/bookings.constants';
import { CALENDAR_PAGE_SIZE, useBookingsRange } from '../api/useAgendaData';
import { useBookingSettings } from '../api/useAgendaSetup';
import { BookingStatusBadge } from './BookingStatusBadge';

const WEEK_DAYS = 7;
const DEFAULT_START_HOUR = 8;
const DEFAULT_END_HOUR = 20;

interface BookingCalendarProps {
  /** Lunes de la semana que se muestra (YYYY-MM-DD, hora de Bogotá). */
  weekStart: string;
  selectedDay: string;
  /** Filtro de la agenda; `null` muestra a todos los profesionales. */
  professionalId: string | null;
  /** Filtro de estado, compartido con la vista de lista. */
  status?: BookingStatus;
  /** Búsqueda, compartida con la vista de lista. */
  query?: string;
  /** Quién puede crear reservas decide si se ofrecen los atajos de alta. */
  canCreate: boolean;
  /** Quita los filtros de estado y búsqueda. */
  onClearFilters: () => void;
  onWeekChange: (weekStart: string) => void;
  onDayChange: (day: string) => void;
  onToday: () => void;
  /** Abre la lista con el mismo rango cuando la semana tiene más reservas de las que caben. */
  onOpenList: (from: string, to: string) => void;
  /** Selector lista/calendario: se pinta junto a «Hoy». */
  viewToggle: React.ReactNode;
}

const CalendarBookingLink: React.FC<{ booking: Booking; flat?: boolean }> = ({ booking, flat = false }) => {
  const { t } = useTranslation();
  const isCancelled = booking.status === 'cancelled' || booking.status === 'expired';
  const time = t('bookingsCalendar.timeRange', { from: formatTime(booking.startsAt), to: formatTime(booking.endsAt) });

  return (
    <Link
      to={panelPath.booking(booking.id)}
      aria-label={
        booking.professionalName
          ? t('bookingsCalendar.itemWithProfessional', {
              time,
              service: booking.serviceName,
              customer: booking.contactName,
              professional: booking.professionalName,
              status: translateKey(BOOKING_STATUS_LABEL[booking.status]),
            })
          : t('bookingsCalendar.item', {
              time,
              service: booking.serviceName,
              customer: booking.contactName,
              status: translateKey(BOOKING_STATUS_LABEL[booking.status]),
            })
      }
      className={`flex min-h-11 flex-col items-start gap-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
        flat
          ? 'rounded-lg bg-[var(--color-surface-subtle)] p-2 hover:bg-[var(--color-surface-hover)]'
          : 'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 hover:border-[var(--color-primary)] hover:bg-[var(--color-surface-hover)]'
      } ${isCancelled ? 'opacity-60' : ''}`}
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
      {booking.professionalName && (
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
          <Icon name="UserRound" size={14} className="shrink-0" />
          <span className="line-clamp-1">{booking.professionalName}</span>
        </span>
      )}
    </Link>
  );
};

/**
 * Calendario semanal: retícula de siete días en pantallas amplias y selección de día con agenda cronológica en espacios menores.
 * Consulta el mismo rango de reservas que la lista, sin inventar horarios ni disponibilidad.
 */
export const BookingCalendar: React.FC<BookingCalendarProps> = ({
  weekStart,
  selectedDay,
  professionalId,
  status,
  query,
  canCreate,
  onClearFilters,
  onWeekChange,
  onDayChange,
  onToday,
  onOpenList,
  viewToggle,
}) => {
  const { t } = useTranslation();
  const isWide = useMediaQuery(WIDE_DESKTOP_MEDIA_QUERY);
  const days = useMemo(() => weekKeys(weekStart), [weekStart]);
  const from = days[0] ?? weekStart;
  const to = days[WEEK_DAYS - 1] ?? weekStart;
  const { data, isLoading, error, refetch } = useBookingsRange(from, to, professionalId, status, query);
  const settings = useBookingSettings();
  const today = todayKey();

  /** La rejilla solo pinta las horas que la agenda puede usar; las reservas siempre caben aunque falte configuración. */
  const hours = useMemo(() => {
    const intervals = (settings.data?.weeklyHours ?? []).flatMap((day) => day.intervals);
    const starts = intervals.map((interval) => Number(interval.start.slice(0, 2)));
    const ends = intervals.map((interval) => {
      const hour = Number(interval.end.slice(0, 2));
      return interval.end.slice(3, 5) === '00' ? Math.max(0, hour - 1) : hour;
    });
    const bookingHours = (data?.items ?? []).map((booking) => Math.floor(minutesOfDay(booking.startsAt) / 60));
    const hasKnownHours = starts.length > 0 || bookingHours.length > 0;
    const first = hasKnownHours ? Math.max(0, Math.min(...starts, ...bookingHours)) : DEFAULT_START_HOUR;
    const last = hasKnownHours ? Math.min(23, Math.max(...ends, ...bookingHours)) : DEFAULT_END_HOUR;
    return Array.from({ length: Math.max(1, last - first + 1) }, (_, index) => first + index);
  }, [settings.data, data]);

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
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onToday} className="min-h-11">
            <Icon name="CalendarCheck" size={14} />
            <span>{t('bookingsCalendar.today')}</span>
          </Button>
          {viewToggle}
        </div>
      </Card>

      {(status || query) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--color-text)]">
            <span className="font-semibold">{t('bookingsCalendar.filtered')}</span>
            {status && <span>{t('bookingsCalendar.filterStatus', { status: translateKey(BOOKING_STATUS_LABEL[status]) })}</span>}
            {query && <span>{t('bookingsCalendar.filterSearch', { query })}</span>}
          </div>
          <Button variant="outline" size="sm" onClick={onClearFilters} className="min-h-11">
            <Icon name="FunnelX" size={14} />
            <span>{t('bookingsCalendar.clearFilters')}</span>
          </Button>
        </div>
      )}

      {isLoading ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          {isWide ? (
            <div className="overflow-hidden rounded-2xl border border-[var(--color-border)]">
              <div className="grid grid-cols-8">
                <Skeleton className="h-20 rounded-none" />
                {days.map((day) => <Skeleton key={day} className="h-20 rounded-none" />)}
                {hours.map((hour) => (
                  <React.Fragment key={hour}>
                    <Skeleton className="h-12 rounded-none" />
                    {days.map((day) => <Skeleton key={`${hour}-${day}`} className="h-12 rounded-none" />)}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <Skeleton className="h-14 w-full rounded-2xl" />
              <Skeleton className="h-52 w-full rounded-2xl" />
            </div>
          )}
        </div>
      ) : error ? (
        <ErrorState title={t('bookingsCalendar.loadError')} error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          {isWide ? null : (
          <div className="space-y-3">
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

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold capitalize text-[var(--color-text)]" aria-live="polite">
                  {formatDayLong(selectedDay)}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {t(selectedBookings.length === 1 ? 'bookingsCalendar.dayCount_one' : 'bookingsCalendar.dayCount_other', { count: selectedBookings.length })}
                  </span>
                  {canCreate && (
                    <Link
                      to={panelPath.bookingNew({ day: selectedDay })}
                      aria-label={t('bookingsCalendar.addDay', { day: formatDayLong(selectedDay) })}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                    >
                      <Icon name="Plus" size={16} />
                    </Link>
                  )}
                </div>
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
            </div>
          </div>
          )}

          {isWide ? (
          <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <div className="grid grid-cols-8 divide-x divide-[var(--color-border)] border-b border-[var(--color-border)]">
              <div aria-hidden="true" />
              {days.map((day) => {
                const items = byDay.get(day) ?? [];
                const isToday = day === today;
                return (
                  <div key={day} className={`flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 p-2 text-center ${isToday ? 'bg-[var(--color-surface-subtle)]' : ''}`}>
                    <h3 className="text-xs font-medium capitalize text-[var(--color-text-muted)]">
                      {formatWeekday(day)}
                      <span className="sr-only">, {formatDayLong(day)}</span>
                    </h3>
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
              {hours.map((hour) => (
                <li key={hour} className="grid grid-cols-8 border-b border-[var(--color-border-subtle)] last:border-b-0">
                  <div className="flex min-h-12 items-start justify-end px-2 py-1 text-[10px] text-[var(--color-text-muted)]">
                    <time>{formatHour(hour)}</time>
                  </div>
                  {days.map((day) => {
                    const cellBookings = byDayHour.get(`${day}:${hour}`) ?? [];
                    return (
                      <div key={day} className="group relative min-h-12 min-w-0 border-l border-[var(--color-border-subtle)] p-1">
                        {cellBookings.length === 0 ? (
                          canCreate ? (
                            <Link
                              to={panelPath.bookingNew({ day, hour: String(hour) })}
                              aria-label={t('bookingsCalendar.addAt', { day: formatDayLong(day), hour: formatHour(hour) })}
                              className="flex min-h-10 items-center justify-center rounded-lg text-[var(--color-text-muted)] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                            >
                              <Icon name="Plus" size={16} />
                            </Link>
                          ) : null
                        ) : (
                          <ul className="space-y-1">
                            {cellBookings.map((booking) => (
                              <li key={booking.id}>
                                <CalendarBookingLink booking={booking} flat />
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </li>
              ))}
            </ol>
          </div>
          ) : null}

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
