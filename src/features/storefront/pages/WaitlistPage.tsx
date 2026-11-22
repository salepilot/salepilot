import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { ApiError } from '@/shared/api';
import { AlertBanner, Button, Card, Dialog, ErrorState, Icon, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { formatTime, formatWhen } from '@/shared/commerce/bookingTime';
import { storePath, usePageTitle } from '@/shared/navigation';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import {
  useAcceptWaitlistOffer,
  useCancelWaitlistEntry,
  useOpenBookingSession,
  useOpenWaitlistSession,
  useWaitlistEntry,
  type StoreWaitlistEntry,
} from '../hooks/booking/useBookingApi';
import { useGoToBooking } from '../hooks/booking/useBookingNavigation';
import { BOOKING_TOKEN_PARAM } from '../hooks/store.constants';

type Tone = 'success' | 'info' | 'warning';

const STATUS_VIEW: Record<StoreWaitlistEntry['status'], { title: TranslationKey; description: TranslationKey; tone: Tone }> = {
  waiting: { title: 'storefront.waitlistPage.statusWaiting', description: 'storefront.waitlistPage.statusWaitingDesc', tone: 'info' },
  offered: { title: 'storefront.waitlistPage.statusOffered', description: 'storefront.waitlistPage.statusOfferedDesc', tone: 'success' },
  booked: { title: 'storefront.waitlistPage.statusBooked', description: 'storefront.waitlistPage.statusBookedDesc', tone: 'success' },
  expired: { title: 'storefront.waitlistPage.statusExpired', description: 'storefront.waitlistPage.statusExpiredDesc', tone: 'warning' },
  cancelled: { title: 'storefront.waitlistPage.statusCancelled', description: 'storefront.waitlistPage.statusCancelledDesc', tone: 'warning' },
};

/**
 * Lugar en la lista de espera de un horario lleno. Si el servidor ofrece el cupo, la persona lo acepta con una acción
 * explícita (se convierte en reserva) o lo rechaza; el servidor decide si la oferta sigue vigente.
 */
export const WaitlistPage: React.FC = () => {
  const { t } = useTranslation();
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const goToBooking = useGoToBooking();
  const token = searchParams.get(BOOKING_TOKEN_PARAM);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [sessionReady, setSessionReady] = useState(token === null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [acceptKey, setAcceptKey] = useState<string>(() => uuidv4());
  const openSession = useOpenWaitlistSession();
  const { mutate: exchange } = openSession;
  const openBookingSession = useOpenBookingSession();

  useEffect(() => {
    if (!token) return;
    exchange(
      { id, token },
      {
        onSettled: () => {
          setSessionReady(true);
          navigate(storePath.waitlist(id), { replace: true });
        },
      },
    );
  }, [exchange, id, navigate, token]);

  const { data: entry, isLoading, error, refetch } = useWaitlistEntry(id, sessionReady);
  const accept = useAcceptWaitlistOffer(id);
  const leave = useCancelWaitlistEntry(id);

  usePageTitle(t('storefront.waitlistPage.title'));
  useEffect(() => {
    h1Ref.current?.focus({ preventScroll: true });
  }, [entry]);

  const containerClass = `${PAGE_WIDTH_CLASSES.narrow} py-6 sm:py-8`;

  const onAccept = async () => {
    try {
      const created = await accept.mutateAsync({ idempotencyKey: acceptKey });
      await openBookingSession.mutateAsync({ id: created.booking.id, token: created.bookingAccessToken });
      goToBooking(created.booking.id, created.paymentUrl);
    } catch (failure) {
      if (failure instanceof ApiError) setAcceptKey(uuidv4());
      void refetch();
    }
  };

  if (!sessionReady || isLoading) {
    return (
      <div className={containerClass} role="status" aria-busy="true" aria-label={t('common.loading')}>
        <Skeleton className="mb-4 h-9 w-64 max-w-full rounded-lg" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !entry) {
    const isAccess = error instanceof ApiError && error.status === 401;
    return (
      <div className={containerClass}>
        <h1 ref={h1Ref} tabIndex={-1} className="mb-4 text-2xl font-bold text-[var(--color-text)] outline-none">
          {t('storefront.waitlistPage.loadError')}
        </h1>
        {isAccess ? <AlertBanner variant="warning" title={t('storefront.waitlistPage.accessRequired')} /> : <ErrorState error={error} onRetry={() => void refetch()} />}
      </div>
    );
  }

  const view = STATUS_VIEW[entry.status];
  const actionError = accept.error ?? leave.error ?? openBookingSession.error;
  const offerCode = actionError instanceof ApiError ? actionError.code : null;

  return (
    <div className={`${containerClass} space-y-6`}>
      <h1 ref={h1Ref} tabIndex={-1} className="text-3xl font-bold text-[var(--color-text)] outline-none">
        {t('storefront.waitlistPage.title')}
      </h1>

      <AlertBanner variant={view.tone} title={t(view.title)}>
        <p className="text-sm">{t(view.description, { time: entry.offerExpiresAt ? formatTime(entry.offerExpiresAt) : '' })}</p>
        {entry.status === 'waiting' && entry.position && <p className="mt-1 text-sm font-medium">{t('storefront.waitlistPage.position', { position: entry.position })}</p>}
      </AlertBanner>

      <Card className="p-4 sm:p-5">
        <p className="text-base font-semibold text-[var(--color-text)]">{entry.serviceName}</p>
        <p className="text-sm capitalize text-[var(--color-text-muted)]">{formatWhen(entry.startsAt)}</p>
        {entry.professionalName && <p className="text-sm text-[var(--color-text-muted)]">{entry.professionalName}</p>}
      </Card>

      {offerCode === 'offer_expired' && <AlertBanner variant="warning" title={t('storefront.waitlistPage.offerExpired')} />}
      {offerCode === 'slot_unavailable' && <AlertBanner variant="warning" title={t('storefront.waitlistPage.slotTaken')} />}
      {actionError && offerCode !== 'offer_expired' && offerCode !== 'slot_unavailable' && (
        <ErrorState title={t('storefront.waitlistPage.actionError')} error={actionError} />
      )}

      <div className="flex flex-wrap gap-2">
        {entry.status === 'offered' && (
          <>
            <Button variant="primary" onClick={() => void onAccept()} isLoading={accept.isPending || openBookingSession.isPending}>
              <Icon name="CalendarCheck" size={16} />
              <span>{t('storefront.waitlistPage.accept')}</span>
            </Button>
            <Button variant="outline" onClick={() => leave.mutate()} isLoading={leave.isPending}>
              <Icon name="X" size={16} />
              <span>{t('storefront.waitlistPage.decline')}</span>
            </Button>
          </>
        )}
        {entry.status === 'waiting' && (
          <Button variant="outline" onClick={() => setConfirmLeave(true)}>
            <Icon name="LogOut" size={16} />
            <span>{t('storefront.waitlistPage.leave')}</span>
          </Button>
        )}
        {entry.status === 'booked' && entry.bookingId && (
          <Button variant="primary" onClick={() => navigate(storePath.booking(entry.bookingId ?? ''))}>
            <Icon name="CalendarCheck" size={16} />
            <span>{t('storefront.waitlistPage.viewBooking')}</span>
          </Button>
        )}
      </div>

      <Link to={storePath.home()} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--color-primary)] underline underline-offset-2">
        <Icon name="ArrowLeft" size={16} />
        {t('storefront.bookingPage.backToStore')}
      </Link>

      <Dialog isOpen={confirmLeave} onClose={() => setConfirmLeave(false)} title={t('storefront.waitlistPage.leaveTitle')} description={t('storefront.waitlistPage.leaveMessage')} maxWidth="sm" dismissible={false}>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
            <Icon name="X" size={16} />
            <span>{t('storefront.waitlistPage.stay')}</span>
          </Button>
          <Button
            variant="danger"
            isLoading={leave.isPending}
            onClick={() => leave.mutate(undefined, { onSuccess: () => setConfirmLeave(false) })}
          >
            <Icon name="LogOut" size={16} />
            <span>{t('storefront.waitlistPage.leave')}</span>
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
