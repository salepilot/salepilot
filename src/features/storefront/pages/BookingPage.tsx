import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import { AlertBanner, Button, Card, Dialog, ErrorState, Icon, Skeleton } from '@/shared/ui';
import { MoneyText } from '@/shared/ui/molecules/MoneyText';
import { useTranslation, translateKey } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { addDaysToKey, formatWhen, todayKey } from '@/shared/commerce/bookingTime';
import { BOOKING_PAYMENT_MODE_LABEL } from '@/shared/commerce/bookingLabels';
import { storePath } from '@/shared/navigation';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { BookingSlotPicker } from '@/shared/ui/commerce/organisms/BookingSlotPicker';
import {
  useCancelBooking,
  useOpenBookingSession,
  useRescheduleBooking,
  useServiceAvailability,
  useStoreBooking,
  type StoreBooking,
} from '../hooks/booking/useBookingApi';
import { BOOKING_TOKEN_PARAM, CANCEL_SCOPES } from '../hooks/store.constants';

type Status = StoreBooking['status'];
type Tone = 'success' | 'info' | 'warning' | 'danger';

const WEEK_DAYS = 7;

const STATUS_VIEW: Record<Status, { title: TranslationKey; description: TranslationKey; tone: Tone }> = {
  pending_payment: { title: 'storefront.bookingPage.statusPendingPayment', description: 'storefront.bookingPage.statusPendingPaymentDesc', tone: 'info' },
  pending_confirmation: { title: 'storefront.bookingPage.statusPendingConfirmation', description: 'storefront.bookingPage.statusPendingConfirmationDesc', tone: 'info' },
  confirmed: { title: 'storefront.bookingPage.statusConfirmed', description: 'storefront.bookingPage.statusConfirmedDesc', tone: 'success' },
  completed: { title: 'storefront.bookingPage.statusCompleted', description: 'storefront.bookingPage.statusCompletedDesc', tone: 'success' },
  no_show: { title: 'storefront.bookingPage.statusNoShow', description: 'storefront.bookingPage.statusNoShowDesc', tone: 'warning' },
  cancelled: { title: 'storefront.bookingPage.statusCancelled', description: 'storefront.bookingPage.statusCancelledDesc', tone: 'warning' },
  expired: { title: 'storefront.bookingPage.statusExpired', description: 'storefront.bookingPage.statusExpiredDesc', tone: 'danger' },
};

const OPEN_STATUSES: readonly Status[] = ['pending_payment', 'pending_confirmation', 'confirmed'];

const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
    <dt className="text-sm text-[var(--color-text-muted)]">{label}</dt>
    <dd className="text-sm font-medium text-[var(--color-text)] sm:text-right">{children}</dd>
  </div>
);

/** Reprogramar: elegir otro horario entre los que ofrece el servidor. */
const RescheduleDialog: React.FC<{ booking: StoreBooking; onClose: () => void }> = ({ booking, onClose }) => {
  const { t } = useTranslation();
  const [weekStart, setWeekStart] = useState<string>(() => todayKey());
  const [selected, setSelected] = useState<string | null>(null);
  const availability = useServiceAvailability({
    slug: booking.serviceSlug,
    from: weekStart,
    to: addDaysToKey(weekStart, WEEK_DAYS - 1),
    participants: booking.participants,
    professionalId: null,
  });
  const reschedule = useRescheduleBooking(booking.id);
  const slots = (availability.data?.slots ?? []).filter((slot) => slot.remainingCapacity > 0);

  const confirm = async () => {
    if (!selected) return;
    try {
      // Se omite el profesional: el servidor conserva el de la reserva.
      await reschedule.mutateAsync({ startsAt: selected });
      onClose();
    } catch {
      setSelected(null);
      void availability.refetch();
    }
  };

  const changeWeek = (next: string) => {
    setWeekStart(next);
    setSelected(null);
  };

  return (
    <Dialog isOpen onClose={onClose} title={t('storefront.bookingPage.rescheduleTitle')} maxWidth="lg">
      <div className="space-y-4">
        {availability.error ? (
          <ErrorState
            title={t('storefront.booking.slotsError')}
            message={t('storefront.bookingPage.actionErrorDesc')}
            error={availability.error}
            onRetry={() => void availability.refetch()}
          />
        ) : (
          <BookingSlotPicker
            slots={slots}
            value={selected}
            onChange={setSelected}
            weekStart={weekStart}
            onWeekChange={changeWeek}
            canGoBack={weekStart > todayKey()}
            isLoading={availability.isLoading}
          />
        )}
        {reschedule.error && <ErrorState title={t('storefront.bookingPage.actionError')} message={t('storefront.bookingPage.actionErrorDesc')} error={reschedule.error} />}
        <div className="flex gap-2">
          <Button variant="primary" className="flex-1" onClick={() => void confirm()} disabled={!selected} isLoading={reschedule.isPending}>
            <Icon name="CalendarCheck" size={16} />
            <span>{t('storefront.bookingPage.rescheduleConfirm')}</span>
          </Button>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            <Icon name="X" size={16} />
            <span>{t('storefront.waitlistPage.stay')}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

/** Cancelar es destructivo: pide confirmación y, en una serie, qué citas cancelar. */
const CancelDialog: React.FC<{ booking: StoreBooking; onClose: () => void }> = ({ booking, onClose }) => {
  const { t } = useTranslation();
  const [scope, setScope] = useState<'single' | 'this_and_future'>('single');
  const cancel = useCancelBooking(booking.id);
  const isSeries = booking.seriesId !== null;

  const confirm = async () => {
    try {
      await cancel.mutateAsync({ reason: null, scope: isSeries ? scope : 'single' });
      onClose();
    } catch {
      // El error se muestra dentro del diálogo.
    }
  };

  return (
    <Dialog isOpen onClose={onClose} title={t('storefront.bookingPage.cancelTitle')} description={t('storefront.bookingPage.cancelMessage')} maxWidth="sm" dismissible={false}>
      <div className="space-y-4">
        {isSeries && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-[var(--color-text)]">{t('storefront.bookingPage.cancelScope')}</legend>
            {CANCEL_SCOPES.map((option) => (
              <label key={option} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[var(--color-text)]">
                <input type="radio" name="cancel-scope" checked={scope === option} onChange={() => setScope(option)} className="h-5 w-5 accent-[var(--color-primary)]" />
                {option === 'single' ? t('storefront.bookingPage.cancelSingle') : t('storefront.bookingPage.cancelFuture')}
              </label>
            ))}
          </fieldset>
        )}
        {cancel.error && <ErrorState title={t('storefront.bookingPage.actionError')} message={t('storefront.bookingPage.actionErrorDesc')} error={cancel.error} />}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            <Icon name="X" size={16} />
            <span>{t('storefront.bookingPage.keep')}</span>
          </Button>
          <Button variant="danger" onClick={() => void confirm()} isLoading={cancel.isPending}>
            <Icon name="CalendarX" size={16} />
            <span>{t('storefront.bookingPage.cancel')}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

/**
 * Consulta de una reserva: estado, detalle, y las acciones que el servidor permite (reprogramar y cancelar). Se
 * abre con el enlace de confirmación (`?token=`), que se cambia por una sesión corta y se quita de la dirección.
 */
export const BookingPage: React.FC = () => {
  const { t } = useTranslation();
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get(BOOKING_TOKEN_PARAM);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [sessionReady, setSessionReady] = useState(token === null);
  const [dialog, setDialog] = useState<'reschedule' | 'cancel' | null>(null);
  const openSession = useOpenBookingSession();
  const { mutate: exchange } = openSession;

  useEffect(() => {
    if (!token) return;
    exchange(
      { id, token },
      {
        onSettled: () => {
          setSessionReady(true);
          navigate(storePath.booking(id), { replace: true });
        },
      },
    );
  }, [exchange, id, navigate, token]);

  const { data: booking, isLoading, error, refetch } = useStoreBooking(id, sessionReady);

  useEffect(() => {
    document.title = booking ? t('storefront.bookingPage.title', { number: booking.bookingNumber }) : t('storefront.waitlistPage.title');
    h1Ref.current?.focus({ preventScroll: true });
  }, [booking, t]);

  const containerClass = `${PAGE_WIDTH_CLASSES.narrow} py-6 sm:py-8`;

  if (!sessionReady || isLoading) {
    return (
      <div className={containerClass} role="status" aria-busy="true" aria-label={t('common.loading')}>
        <Skeleton className="mb-4 h-9 w-72 max-w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !booking) {
    const isAccess = error instanceof ApiError && error.status === 401;
    const isMissing = error instanceof ApiError && error.status === 404;
    return (
      <div className={containerClass}>
        <h1 ref={h1Ref} tabIndex={-1} className="mb-4 text-2xl font-bold text-[var(--color-text)] outline-none">
          {isMissing ? t('storefront.bookingPage.notFound') : t('storefront.bookingPage.loadError')}
        </h1>
        {isAccess ? <AlertBanner variant="warning" title={t('storefront.bookingPage.accessRequired')} /> : <ErrorState error={error} onRetry={() => void refetch()} />}
      </div>
    );
  }

  const view = STATUS_VIEW[booking.status];
  const isOpen = OPEN_STATUSES.includes(booking.status);

  return (
    <div className={`${containerClass} space-y-6`}>
      <div className="space-y-1">
        <h1 ref={h1Ref} tabIndex={-1} className="text-3xl font-bold text-[var(--color-text)] outline-none">
          {t('storefront.bookingPage.title', { number: booking.bookingNumber })}
        </h1>
      </div>

      <AlertBanner variant={view.tone} title={t(view.title)}>
        <p className="text-sm">{t(view.description)}</p>
        {booking.status === 'pending_payment' && <p className="mt-1 text-sm font-medium">{t('storefront.bookingPage.checking')}</p>}
      </AlertBanner>

      <Card className="p-4 sm:p-5">
        <dl className="space-y-3">
          <DetailRow label={t('storefront.bookingPage.service')}>{booking.serviceName}</DetailRow>
          <DetailRow label={t('storefront.bookingPage.when')}>
            <span className="capitalize">{formatWhen(booking.startsAt)}</span>
          </DetailRow>
          <DetailRow label={t('storefront.bookingPage.people')}>{booking.participants}</DetailRow>
          {booking.professionalName && <DetailRow label={t('storefront.bookingPage.professional')}>{booking.professionalName}</DetailRow>}
          {booking.seriesId && booking.seriesIndex && booking.seriesTotal && (
            <DetailRow label={t('storefront.booking.repeat')}>{t('storefront.bookingPage.series', { index: booking.seriesIndex, total: booking.seriesTotal })}</DetailRow>
          )}
          <DetailRow label={t('storefront.bookingPage.total')}>
            <MoneyText amount={booking.totalCop} mode="exact" size="md" />
          </DetailRow>
          <DetailRow label={t('storefront.bookingPage.paymentMode')}>{translateKey(BOOKING_PAYMENT_MODE_LABEL[booking.paymentMode])}</DetailRow>
          {booking.depositCop > 0 && (
            <DetailRow label={t('storefront.bookingPage.paidOnline')}>
              <MoneyText amount={booking.depositCop} mode="exact" size="md" />
            </DetailRow>
          )}
          {booking.balanceCop > 0 && (
            <DetailRow label={t('storefront.bookingPage.balance')}>
              <MoneyText amount={booking.balanceCop} mode="exact" size="md" />
            </DetailRow>
          )}
          {booking.venue && (
            <DetailRow label={t('storefront.bookingPage.venue')}>
              {booking.venue.address}, {booking.venue.city}
              {booking.venue.reference ? ` · ${booking.venue.reference}` : ''}
            </DetailRow>
          )}
          {booking.notes && <DetailRow label={t('storefront.bookingPage.notes')}>{booking.notes}</DetailRow>}
          {booking.cancelDeadline && (
            <DetailRow label={t('storefront.bookingPage.cancelUntil')}>
              <span className="capitalize">{formatWhen(booking.cancelDeadline)}</span>
            </DetailRow>
          )}
          {booking.rescheduleDeadline && (
            <DetailRow label={t('storefront.bookingPage.rescheduleUntil')}>
              <span className="capitalize">{formatWhen(booking.rescheduleDeadline)}</span>
            </DetailRow>
          )}
        </dl>
      </Card>

      {isOpen && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {booking.canReschedule && (
              <Button variant="outline" onClick={() => setDialog('reschedule')}>
                <Icon name="CalendarClock" size={16} />
                <span>{t('storefront.bookingPage.reschedule')}</span>
              </Button>
            )}
            {booking.canCancel && (
              <Button variant="danger" onClick={() => setDialog('cancel')}>
                <Icon name="CalendarX" size={16} />
                <span>{t('storefront.bookingPage.cancel')}</span>
              </Button>
            )}
          </div>
          {booking.canReschedule && (
            <p className="text-xs text-[var(--color-text-muted)]">{t('storefront.bookingPage.reschedulesLeft', { count: booking.reschedulesRemaining })}</p>
          )}
          {!booking.canCancel && <p className="text-xs text-[var(--color-text-muted)]">{t('storefront.bookingPage.cancelClosed')}</p>}
        </div>
      )}

      <Link to={storePath.home()} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--color-primary)] underline underline-offset-2">
        <Icon name="ArrowLeft" size={16} />
        {t('storefront.bookingPage.backToStore')}
      </Link>

      {dialog === 'reschedule' && <RescheduleDialog booking={booking} onClose={() => setDialog(null)} />}
      {dialog === 'cancel' && <CancelDialog booking={booking} onClose={() => setDialog(null)} />}
    </div>
  );
};
