import React from 'react';
import { Link } from 'react-router-dom';
import { Icon, IconButton, MoneyText, SortableTableHead, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui';
import { useTableSort } from '@/shared/hooks';
import { useTranslation, translateKey } from '@/shared/i18n';
import { formatWhen } from '@/shared/commerce/bookingTime';
import { BOOKING_PAYMENT_LABEL, BOOKING_STATUS_LABEL } from '@/shared/commerce/bookingLabels';
import { panelPath } from '@/shared/navigation';
import type { Booking, BookingSort } from '../api/bookings.constants';
import { BookingStatusBadge } from './BookingStatusBadge';

interface BookingTableProps {
  bookings: Booking[];
  serverSort: BookingSort | undefined;
  onServerSortChange: (sort: BookingSort) => void;
  onSelect: (booking: Booking) => void;
}

const NUMBER_LINK_CLASSES =
  'font-mono font-bold text-xs text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

/** Claves de orden (identificadores, no texto visible). */
const SORT_KEYS = { number: 'bookingNumber', customer: 'contactName', service: 'serviceName', when: 'startsAt', status: 'status' } as const;
/** Columnas compactas (no crecen) y flexibles (se recortan con elipsis y conservan el texto completo en `title`). */
const COMPACT_COL = 'whitespace-nowrap';
const FLEX_CELL = 'min-w-36 max-w-56 xl:max-w-72';
const SERVER_SORTS = { ascending: 'startsAt_asc', descending: 'startsAt_desc' } as const;

export const BookingTable: React.FC<BookingTableProps> = ({ bookings, serverSort, onServerSortChange, onSelect }) => {
  const { t } = useTranslation();
  const { sort, toggleSort, ariaSort, sortRows } = useTableSort(
    serverSort
      ? { key: SORT_KEYS.when, direction: serverSort === 'startsAt_asc' ? 'asc' : 'desc' }
      : null,
  );
  const toggleWhenSort = () => {
    const nextSort = sort?.key !== SORT_KEYS.when || sort.direction === 'desc' ? SERVER_SORTS.ascending : SERVER_SORTS.descending;
    onServerSortChange(nextSort);
    toggleSort(SORT_KEYS.when);
  };

  // La fecha usa orden de servidor para que el cursor mantenga el orden entre páginas.
  const rows = sortRows(bookings, {
    [SORT_KEYS.number]: (booking) => booking.bookingNumber,
    [SORT_KEYS.customer]: (booking) => booking.contactName,
    [SORT_KEYS.service]: (booking) => booking.serviceName,
    ...(serverSort ? {} : { [SORT_KEYS.when]: (booking: Booking) => booking.startsAt }),
    [SORT_KEYS.status]: (booking) => translateKey(BOOKING_STATUS_LABEL[booking.status]),
  });

  return (
    <Table density="compact">
      <TableHeader>
        <TableRow>
          <SortableTableHead className={COMPACT_COL} sort={ariaSort(SORT_KEYS.number)} onToggle={() => toggleSort(SORT_KEYS.number)}>
            {t('bookings.columns.number')}
          </SortableTableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.customer)} onToggle={() => toggleSort(SORT_KEYS.customer)}>
            {t('bookings.columns.customer')}
          </SortableTableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.service)} onToggle={() => toggleSort(SORT_KEYS.service)}>
            {t('bookings.columns.service')}
          </SortableTableHead>
          <SortableTableHead className={COMPACT_COL} sort={ariaSort(SORT_KEYS.when)} onToggle={toggleWhenSort}>
            {t('bookings.columns.when')}
          </SortableTableHead>
          <SortableTableHead className={COMPACT_COL} sort={ariaSort(SORT_KEYS.status)} onToggle={() => toggleSort(SORT_KEYS.status)}>
            {t('bookings.columns.status')}
          </SortableTableHead>
          <TableHead className={`${COMPACT_COL} text-right`}>{t('bookings.columns.total')}</TableHead>
          <TableHead className="text-right">
            <span className="sr-only">{t('common.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((booking) => (
          <TableRow key={booking.id} className="transition-colors hover:bg-[var(--color-surface-hover)]">
            <TableCell>
              <Link to={panelPath.booking(booking.id)} className={`${NUMBER_LINK_CLASSES} whitespace-nowrap`}>
                {booking.bookingNumber}
              </Link>
            </TableCell>
            <TableCell className={`${FLEX_CELL} font-medium text-[var(--color-text)]`}>
              <span className="block truncate" title={booking.contactName}>{booking.contactName}</span>
            </TableCell>
            <TableCell className={FLEX_CELL}>
              <span className="block truncate" title={booking.serviceName}>{booking.serviceName}</span>
              {booking.professionalName && (
                <span className="flex min-w-0 items-center gap-1 text-xs text-[var(--color-text-muted)]">
                  <Icon name="UserRound" size={12} className="shrink-0" />
                  <span className="truncate" title={booking.professionalName}>{booking.professionalName}</span>
                </span>
              )}
            </TableCell>
            <TableCell className={COMPACT_COL}>
              <span className="block capitalize">{formatWhen(booking.startsAt)}</span>
              <span className="block text-xs text-[var(--color-text-muted)]">{t(booking.participants === 1 ? 'bookings.people_one' : 'bookings.people_other', { count: booking.participants })}</span>
            </TableCell>
            <TableCell className={COMPACT_COL}>
              <BookingStatusBadge status={booking.status} />
            </TableCell>
            <TableCell className={`${COMPACT_COL} text-right`}>
              <MoneyText amount={booking.totalCop} size="sm" className="font-bold" />
              {booking.paymentStatus !== 'not_required' && (
                <span className="block text-xs text-[var(--color-text-muted)]">{translateKey(BOOKING_PAYMENT_LABEL[booking.paymentStatus])}</span>
              )}
            </TableCell>
            <TableCell className="text-right">
              <IconButton
                variant="outline"
                onClick={() => onSelect(booking)}
                aria-label={t('bookings.open', { number: booking.bookingNumber })}
                title={t('bookings.open', { number: booking.bookingNumber })}
              >
                <Icon name="Eye" size={16} />
              </IconButton>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
