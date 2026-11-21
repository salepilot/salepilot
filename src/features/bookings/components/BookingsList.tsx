import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, EmptyState, ErrorState, Icon, ListToolbar, Skeleton } from '@/shared/ui';
import { DESKTOP_NAV_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { isDateKey, todayKey } from '@/shared/commerce/bookingTime';
import { panelPath } from '@/shared/navigation';
import {
  BOOKING_PARAMS,
  BOOKING_SCOPE_PARAM,
  BOOKING_SCOPES,
  BOOKING_SORT_PARAM,
  BOOKING_SORTS,
  BOOKING_STATUSES,
  type Booking,
  type BookingScope,
} from '../api/bookings.constants';
import type { BookingListFilters } from '../api/queryKeys';
import { useBookingsList } from '../api/useBookings';
import { BookingCard } from './BookingCard';
import { BookingFilters } from './BookingFilters';
import { BookingScopeControl } from './BookingScopeControl';
import { BookingTable } from './BookingTable';

const dateParam = (value: string | null): string | undefined => (value && isDateKey(value) ? value : undefined);

/**
 * Lista de la agenda: filtros en la dirección, una sola vista montada (tabla desde 1024 px, tarjetas por debajo)
 * y paginación por cursor.
 */
interface BookingsListProps {
  /** Selector lista/calendario: se pinta en la barra de la lista. */
  viewToggle: React.ReactNode;
  /** Con permiso de crear, el vacío sin filtros ofrece «Crear reserva» en lugar del catálogo. */
  canCreate?: boolean;
}

export const BookingsList: React.FC<BookingsListProps> = ({ viewToggle, canCreate = false }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isTableAvailable = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);

  const scope: BookingScope =
    searchParams.get(BOOKING_SCOPE_PARAM) === BOOKING_SCOPES.all ? BOOKING_SCOPES.all : BOOKING_SCOPES.upcoming;
  const explicitFrom = dateParam(searchParams.get(BOOKING_PARAMS.from));
  const explicitTo = dateParam(searchParams.get(BOOKING_PARAMS.to));
  const filters: BookingListFilters = {
    status: BOOKING_STATUSES.find((status) => status === searchParams.get(BOOKING_PARAMS.status)),
    // La agenda abre en «Próximas»: sin fechas explícitas, el historial no tapa las citas de hoy en adelante.
    from: explicitFrom ?? (scope === BOOKING_SCOPES.upcoming ? todayKey() : undefined),
    to: explicitTo,
    q: searchParams.get(BOOKING_PARAMS.query) || undefined,
    contactId: searchParams.get(BOOKING_PARAMS.contactId) || undefined,
    professionalId: searchParams.get(BOOKING_PARAMS.professionalId) || undefined,
    sort: BOOKING_SORTS.find((sort) => sort === searchParams.get(BOOKING_SORT_PARAM)),
  };
  const otherFilters = Boolean(filters.status || explicitFrom || explicitTo || filters.q || filters.professionalId);
  const hasFilters = Boolean(filters.contactId) || otherFilters;
  const contactOnly = Boolean(filters.contactId) && !otherFilters;

  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useBookingsList(filters);
  const bookings = data?.pages.flatMap((page) => page.items) ?? [];

  const clearFilters = () =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const key of Object.values(BOOKING_PARAMS)) next.delete(key);
        return next;
      },
      { replace: true },
    );
  const clearContact = () =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(BOOKING_PARAMS.contactId);
        next.delete(BOOKING_PARAMS.cursor);
        return next;
      },
      { replace: true },
    );
  const changeScope = (nextScope: BookingScope) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(BOOKING_PARAMS.from);
        next.delete(BOOKING_PARAMS.to);
        next.delete(BOOKING_PARAMS.cursor);
        if (nextScope === BOOKING_SCOPES.all) next.set(BOOKING_SCOPE_PARAM, BOOKING_SCOPES.all);
        else next.delete(BOOKING_SCOPE_PARAM);
        return next;
      },
      { replace: true },
    );
  const open = (booking: Booking) => navigate(panelPath.booking(booking.id));

  return (
    <div className="space-y-6">
      {filters.contactId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
          <p className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)]">
            <Icon name="UserRound" size={16} className="text-[var(--color-primary)]" />
            <span>{bookings[0] ? t('bookings.filters.ofContact', { name: bookings[0].contactName }) : t('bookings.filters.ofContactGeneric')}</span>
          </p>
          <Button variant="outline" size="sm" onClick={clearContact}>
            <Icon name="X" size={14} />
            <span>{t('bookings.filters.clearContact')}</span>
          </Button>
        </div>
      )}

      <BookingFilters scope={scope} onScopeChange={changeScope} />

      <ListToolbar
        isLoading={isLoading}
        summary={
          <>
            {t(bookings.length === 1 ? 'bookings.showing_one' : 'bookings.showing_other', { count: bookings.length })}
            <span className="hidden lg:inline">{` · ${t(scope === BOOKING_SCOPES.upcoming ? 'bookings.scope.upcomingHint' : 'bookings.scope.allHint')}`}</span>
          </>
        }
      >
        {isTableAvailable && <BookingScopeControl scope={scope} onChange={changeScope} />}
        {viewToggle}
      </ListToolbar>

      {isLoading ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          {isTableAvailable ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <div className={RESPONSIVE_GRID.entity}>
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-40 w-full rounded-2xl" />
              ))}
            </div>
          )}
        </div>
      ) : isError ? (
        <ErrorState error={error} title={t('bookings.loadError')} message={t('bookings.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : bookings.length === 0 ? (
        contactOnly && scope === BOOKING_SCOPES.upcoming ? (
          <EmptyState
            headingLevel="h3"
            title={t('bookings.emptyContactUpcomingTitle')}
            description={t('bookings.emptyContactUpcomingDesc')}
            actionLabel={t('bookings.scope.all')}
            actionIcon={<Icon name="CalendarDays" size={14} />}
            onAction={() => changeScope(BOOKING_SCOPES.all)}
          />
        ) : contactOnly ? (
          <EmptyState
            headingLevel="h3"
            title={t('bookings.emptyContactTitle')}
            description={t('bookings.emptyContactDesc')}
            actionLabel={t('bookings.filters.clearContact')}
            actionIcon={<Icon name="FunnelX" size={14} />}
            onAction={clearContact}
          />
        ) : !hasFilters && scope === BOOKING_SCOPES.upcoming ? (
          <EmptyState
            headingLevel="h3"
            title={t('bookings.emptyUpcomingTitle')}
            description={t('bookings.emptyUpcomingDesc')}
            actionLabel={t('bookings.scope.all')}
            actionIcon={<Icon name="CalendarDays" size={14} />}
            onAction={() => changeScope(BOOKING_SCOPES.all)}
          />
        ) : hasFilters ? (
          <EmptyState
            headingLevel="h3"
            title={t('bookings.emptyFilteredTitle')}
            description={t('bookings.emptyFilteredDesc')}
            actionLabel={t('bookings.filters.clear')}
            actionIcon={<Icon name="FunnelX" size={14} />}
            onAction={clearFilters}
          />
        ) : (
          <EmptyState
            headingLevel="h3"
            title={t('bookings.emptyTitle')}
            description={t('bookings.emptyDesc')}
            actionLabel={t(canCreate ? 'bookings.createBooking' : 'bookings.emptyAction')}
            actionIcon={<Icon name={canCreate ? 'Plus' : 'Package'} size={14} />}
            onAction={() => navigate(canCreate ? panelPath.bookingNew() : panelPath.catalog())}
          />
        )
      ) : (
        <div className="space-y-4">
          {isTableAvailable ? (
            <BookingTable
              key={filters.sort ?? 'default'}
              bookings={bookings}
              serverSort={filters.sort}
              onServerSortChange={(sort) =>
                setSearchParams(
                  (previous) => {
                    const next = new URLSearchParams(previous);
                    if (sort) next.set(BOOKING_SORT_PARAM, sort);
                    else next.delete(BOOKING_SORT_PARAM);
                    next.delete(BOOKING_PARAMS.cursor);
                    return next;
                  },
                  { replace: true },
                )
              }
              onSelect={open}
            />
          ) : (
            <div className={RESPONSIVE_GRID.entity}>
              {bookings.map((booking) => (
                <BookingCard key={booking.id} booking={booking} onSelect={open} />
              ))}
            </div>
          )}

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
                <Icon name="ChevronDown" size={16} />
                <span>{t('bookings.loadMore')}</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
