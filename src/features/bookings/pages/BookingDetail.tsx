import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import { BackButton, Button, Card, ErrorState, Icon, LinkButton, MoneyText, Skeleton } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import { formatWhen } from '@/shared/commerce/bookingTime';
import { BOOKING_PAYMENT_LABEL, BOOKING_SOURCE_LABEL } from '@/shared/commerce/bookingLabels';
import { panelPath, useBackNavigation } from '@/shared/navigation';
import { useSession } from '@/shared/session';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useBooking } from '../api/useBookings';
import { BookingActions } from '../components/BookingActions';
import { BookingStatusBadge } from '../components/BookingStatusBadge';

const EDIT_ROLES: readonly string[] = ['owner', 'admin', 'agent'];

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <dt className="block text-xs font-medium text-[var(--color-text-subtle)]">{label}</dt>
    <dd className="text-sm font-semibold text-[var(--color-text)] break-words">{children}</dd>
  </div>
);

const SectionTitle: React.FC<{ icon: React.ComponentProps<typeof Icon>['name']; children: React.ReactNode }> = ({ icon, children }) => (
  <h2 className="flex items-center gap-2 border-b border-[var(--color-border)] pb-2 text-base font-semibold text-[var(--color-text)]">
    <Icon name={icon} size={18} className="text-[var(--color-primary)]" />
    <span>{children}</span>
  </h2>
);

/** Detalle de una reserva: cliente, cita, cobro, origen y las acciones que permite su estado. */
export const BookingDetail: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { goBack, previous } = useBackNavigation();
  const { user } = useSession();
  const { data: booking, isLoading, error, refetch } = useBooking(id);
  const [heading, setHeading] = useState<HTMLHeadingElement | null>(null);
  const [notice, setNotice] = useState('');

  // La reserva se abre desde la agenda y también desde el chat del cliente: el retorno es el historial.
  const cameFromConversation = previous?.pathname.startsWith(`${panelPath.conversations()}/`) ?? false;
  const backLabel = cameFromConversation ? t('bookingsDetail.backToConversation') : t('bookingsDetail.back');

  useEffect(() => {
    heading?.focus({ preventScroll: true });
  }, [booking?.id, heading]);

  /** Título propio por reserva: la ruta dinámica no está en el mapa de títulos. */
  useEffect(() => {
    if (booking?.bookingNumber) document.title = t('bookingsDetail.documentTitle', { number: booking.bookingNumber, app: t('common.appName') });
  }, [booking?.bookingNumber, t]);

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.detail} space-y-6`}>
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-8 w-48 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !booking) {
    // Solo un 404 significa que no existe; un fallo de red o del servidor no.
    const isNotFound = !booking && (!error || (error instanceof ApiError && error.status === 404));
    return (
      <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-4`}>
        <h1 ref={setHeading} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
          {isNotFound ? t('bookingsDetail.notFoundTitle') : t('bookingsDetail.loadErrorTitle')}
        </h1>
        <ErrorState message={isNotFound ? t('bookingsDetail.notFoundDesc') : t('bookingsDetail.loadErrorDesc')} error={error} {...(error ? { onRetry: () => void refetch() } : {})} />
        <Button variant="outline" onClick={() => goBack(panelPath.bookings())}>
          <Icon name="ArrowLeft" size={16} />
          <span>{backLabel}</span>
        </Button>
      </div>
    );
  }

  const cancelledByLabel =
    booking.cancelledBy === 'customer'
      ? t('bookingsDetail.cancelledByCustomer')
      : booking.cancelledBy === 'business'
        ? t('bookingsDetail.cancelledByBusiness')
        : booking.cancelledBy === 'system'
          ? t('bookingsDetail.cancelledBySystem')
          : null;

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`}>
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <BackButton fallback={panelPath.bookings()} label={backLabel} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 ref={setHeading} tabIndex={-1} className="break-words text-2xl font-bold text-[var(--color-text)] outline-none">
                {t('bookingsDetail.title', { number: booking.bookingNumber })}
              </h1>
              <BookingStatusBadge status={booking.status} />
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">{t('bookingsDetail.registered', { date: formatDate(new Date(booking.createdAt)) })}</p>
          </div>
        </div>
        {booking.conversationId && (
          <LinkButton to={panelPath.conversation(booking.conversationId)} variant="secondary" size="md" className="text-sm">
            <Icon name="MessageSquare" size={16} />
            <span>{t('bookingsDetail.viewConversation')}</span>
          </LinkButton>
        )}
      </div>

      <p role="status" aria-live="polite" className="text-sm font-medium text-[var(--color-success-text)]">
        {notice}
      </p>

      <div className={RESPONSIVE_GRID.split}>
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4 p-5">
            <SectionTitle icon="CalendarClock">{t('bookingsDetail.bookingSection')}</SectionTitle>
            <dl className={`${RESPONSIVE_GRID.form} text-sm`}>
              <Row label={t('bookingsDetail.service')}>{booking.serviceName}</Row>
              <Row label={t('bookingsDetail.when')}>
                <span className="capitalize">{formatWhen(booking.startsAt)}</span>
              </Row>
              <Row label={t('bookingsDetail.people')}>{booking.participants}</Row>
              {booking.professionalName && <Row label={t('bookingsDetail.professional')}>{booking.professionalName}</Row>}
              {booking.rescheduleCount > 0 && <Row label={t('bookingsDetail.reschedules')}>{booking.rescheduleCount}</Row>}
              {booking.notes && (
                <div className="sm:col-span-2">
                  <Row label={t('bookingsDetail.notes')}>{booking.notes}</Row>
                </div>
              )}
            </dl>
          </Card>

          <Card className="space-y-4 p-5">
            <SectionTitle icon="UserRound">{t('bookingsDetail.customerSection')}</SectionTitle>
            <dl className={`${RESPONSIVE_GRID.form} text-sm`}>
              <Row label={t('bookingsDetail.customer')}>{booking.contactName}</Row>
              <Row label={t('bookingsDetail.phone')}>
                <MaskedValue value={booking.contactPhone} type="phone" />
              </Row>
            </dl>
            <LinkButton to={panelPath.contact(booking.contactId)} variant="outline" size="sm">
              <Icon name="UserRound" size={14} />
              <span>{t('bookingsDetail.viewContact')}</span>
            </LinkButton>
          </Card>

          {cancelledByLabel && (
            <Card className="space-y-3 p-5">
              <SectionTitle icon="CalendarX">{t('bookingsDetail.cancelledSection')}</SectionTitle>
              <dl className={`${RESPONSIVE_GRID.form} text-sm`}>
                <Row label={t('bookingsDetail.cancelledBy')}>{cancelledByLabel}</Row>
                {booking.cancelReason && <Row label={t('bookingsDetail.reason')}>{booking.cancelReason}</Row>}
              </dl>
            </Card>
          )}

          <BookingActions booking={booking} onNotice={setNotice} canEdit={EDIT_ROLES.includes(user?.role ?? '')} />
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <SectionTitle icon="Wallet">{t('bookingsDetail.paymentSection')}</SectionTitle>
            <dl className="space-y-3 text-sm">
              <Row label={t('bookingsDetail.total')}>
                <MoneyText amount={booking.totalCop} mode="exact" size="md" className="font-bold" />
              </Row>
              {booking.depositCop > 0 && (
                <Row label={t('bookingsDetail.deposit')}>
                  <MoneyText amount={booking.depositCop} mode="exact" size="md" />
                </Row>
              )}
              {booking.balanceCop > 0 && (
                <Row label={t('bookingsDetail.balance')}>
                  <MoneyText amount={booking.balanceCop} mode="exact" size="md" />
                </Row>
              )}
              {booking.refundedCop > 0 && (
                <Row label={t('bookingsDetail.refunded')}>
                  <MoneyText amount={booking.refundedCop} mode="exact" size="md" />
                </Row>
              )}
              <Row label={t('bookingsDetail.paymentStatus')}>{t(BOOKING_PAYMENT_LABEL[booking.paymentStatus])}</Row>
            </dl>
          </Card>

          <Card className="space-y-3 p-5">
            <SectionTitle icon="Route">{t('bookingsDetail.originSection')}</SectionTitle>
            <dl className="space-y-3 text-sm">
              <Row label={t('bookingsDetail.source')}>{t(BOOKING_SOURCE_LABEL[booking.source])}</Row>
              {booking.seriesId && booking.seriesIndex && booking.seriesTotal && (
                <Row label={t('bookingsDetail.seriesSection')}>{t('bookingsDetail.seriesPosition', { index: booking.seriesIndex, total: booking.seriesTotal })}</Row>
              )}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
};
