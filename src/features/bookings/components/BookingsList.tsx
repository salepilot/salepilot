import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, EmptyState, ErrorState, Icon, Skeleton } from '@/shared/ui';
import { DESKTOP_NAV_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { BOOKING_PARAMS, BOOKING_SORT_PARAM, BOOKING_SORTS, BOOKING_STATUSES, type Booking } from '../api/bookings.constants';
import type { BookingListFilters } from '../api/queryKeys';
import { useBookingsList } from '../api/useBookings';
import { BookingCard } from './BookingCard';
import { BookingFilters } from './BookingFilters';
import { BookingTable } from './BookingTable';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const dateParam = (value: string | null): string | undefined => (value && DATE_KEY.test(value) ? value : undefined);

/**
 * Lista de la agenda: filtros en la dirección, una sola vista montada (tabla desde 1024 px, tarjetas por debajo)
 * y paginación por cursor.
 */
export const BookingsList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isTableAvailable = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);

  const filters: BookingListFilters = {
    status: BOOKING_STATUSES.find((status) => status === searchParams.get(BOOKING_PARAMS.status)),
    from: dateParam(searchParams.get(BOOKING_PARAMS.from)),
    to: dateParam(searchParams.get(BOOKING_PARAMS.to)),
    q: searchParams.get(BOOKING_PARAMS.query) || undefined,
    contactId: searchParams.get(BOOKING_PARAMS.contactId) || undefined,
    sort: BOOKING_SORTS.find((sort) => sort === searchParams.get(BOOKING_SORT_PARAM)),
  };
  const hasFilters = Boolean(filters.status || filters.from || filters.to || filters.q || filters.contactId);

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

      <BookingFilters />

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} title={t('bookings.loadError')} message={t('bookings.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : bookings.length === 0 ? (
        hasFilters ? (
          <EmptyState
            headingLevel="h2"
            title={t('bookings.emptyFilteredTitle')}
            description={t('bookings.emptyFilteredDesc')}
            actionLabel={t('bookings.filters.clear')}
            actionIcon={<Icon name="FunnelX" size={14} />}
            onAction={clearFilters}
          />
        ) : (
          <EmptyState
            headingLevel="h2"
            title={t('bookings.emptyTitle')}
            description={t('bookings.emptyDesc')}
            actionLabel={t('bookings.emptyAction')}
            actionIcon={<Icon name="Package" size={14} />}
            onAction={() => navigate(panelPath.catalog())}
          />
        )
      ) : (
        <div className="space-y-4">
          <p className="px-1 text-xs font-medium text-[var(--color-text-muted)]" aria-live="polite">
            {t(bookings.length === 1 ? 'bookings.showing_one' : 'bookings.showing_other', { count: bookings.length })}
          </p>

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
