import React, { useState } from 'react';
import { ApiError } from '@/shared/api';
import { AlertBanner, Button, Dialog, ErrorState, FormField, Icon, Select, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { addDaysToKey, todayKey } from '@/shared/commerce/bookingTime';
import { BookingSlotPicker } from '@/shared/ui/commerce/organisms/BookingSlotPicker';
import { OPEN_BOOKING_STATUSES, RESCHEDULE_WEEK_DAYS, type Booking } from '../api/bookings.constants';
import { useEnabledServices, useProfessionals } from '../api/useAgendaData';
import { useCancelBookingSeries, usePanelAvailability, useRescheduleBooking, useUpdateBookingStatus } from '../api/useBookings';

const REASON_MAX = 300;

/** Mensaje claro para los errores de negocio del servidor; los demás usan el genérico con el requestId. */
const errorMessageKey = (error: unknown): TranslationKey | null => {
  if (!(error instanceof ApiError)) return null;
  if (error.code === 'invalid_transition') return 'bookingsDetail.errInvalidTransition';
  if (error.code === 'slot_unavailable') return 'bookingsDetail.errSlotUnavailable';
  return null;
};

const ActionError: React.FC<{ error: unknown }> = ({ error }) => {
  const { t } = useTranslation();
  if (!error) return null;
  const key = errorMessageKey(error);
  return key ? (
    <AlertBanner variant="warning" title={t(key)} />
  ) : (
    <ErrorState title={t('bookingsDetail.actionError')} message={t('bookingsDetail.actionErrorDesc')} error={error} />
  );
};

interface ReasonDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  isLoading: boolean;
  error: unknown;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

/** Cancelar es destructivo: motivo obligatorio, icono, texto y confirmación; no se descarta por un roce. */
const ReasonDialog: React.FC<ReasonDialogProps> = ({ title, message, confirmLabel, isLoading, error, onConfirm, onClose }) => {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [showError, setShowError] = useState(false);

  const submit = () => {
    if (reason.trim() === '') {
      setShowError(true);
      return;
    }
    onConfirm(reason.trim());
  };

  return (
    <Dialog isOpen onClose={onClose} title={title} description={message} maxWidth="sm" dismissible={false}>
      <div className="space-y-4">
        <FormField label={t('bookingsDetail.reasonLabel')} hint={t('bookingsDetail.reasonHint')} error={showError && reason.trim() === '' ? t('bookingsDetail.errReason') : undefined} required>
          <Textarea rows={3} maxLength={REASON_MAX} value={reason} onChange={(event) => setReason(event.target.value)} />
        </FormField>
        <ActionError error={error} />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            <Icon name="X" size={16} />
            <span>{t('bookingsDetail.keep')}</span>
          </Button>
          <Button variant="danger" onClick={submit} isLoading={isLoading}>
            <Icon name="CalendarX" size={16} />
            <span>{confirmLabel}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

/** Reprogramar: elegir otro horario entre los que ofrece la agenda (sin contar la propia reserva). */
const RescheduleDialog: React.FC<{ booking: Booking; onDone: () => void; onClose: () => void }> = ({ booking, onDone, onClose }) => {
  const { t } = useTranslation();
  const [weekStart, setWeekStart] = useState<string>(() => todayKey());
  const [selected, setSelected] = useState<string | null>(null);
  const [professionalId, setProfessionalId] = useState<string>(() => booking.professionalId ?? '');
  const professionals = useProfessionals();
  const services = useEnabledServices();
  const service = services.data?.find((candidate) => candidate.productId === booking.productId);
  const servicePros = (professionals.data ?? []).filter(
    (professional) => professional.isActive && (service?.professionalIds ?? []).includes(professional.id),
  );
  // Si el profesional actual ya no atiende el servicio, se usa «cualquiera disponible» sin un efecto de estado.
  const effectiveProfessionalId = professionalId && servicePros.some((professional) => professional.id === professionalId) ? professionalId : '';
  const availability = usePanelAvailability({
    productId: booking.productId,
    from: weekStart,
    to: addDaysToKey(weekStart, RESCHEDULE_WEEK_DAYS - 1),
    participants: booking.participants,
    professionalId: effectiveProfessionalId || null,
    excludeBookingId: booking.id,
  });
  const reschedule = useRescheduleBooking(booking.id);

  const confirm = async () => {
    if (!selected) return;
    try {
      await reschedule.mutateAsync({ startsAt: selected, professionalId: effectiveProfessionalId || null });
      onDone();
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
    <Dialog isOpen onClose={onClose} title={t('bookingsDetail.rescheduleTitle')} description={t('bookingsDetail.rescheduleHint')} maxWidth="lg">
      <div className="space-y-4">
        {servicePros.length > 0 ? (
          <FormField label={t('bookingsDetail.rescheduleProfessional')}>
            <Select
              value={effectiveProfessionalId}
              onChange={(event) => {
                setProfessionalId(event.target.value);
                setSelected(null);
              }}
              options={[
                { value: '', label: t('bookingsNew.anyProfessional') },
                ...servicePros.map((professional) => ({ value: professional.id, label: professional.name })),
              ]}
            />
          </FormField>
        ) : (
          <p className="text-sm text-[var(--color-text-muted)]">
            {t('bookingsDetail.rescheduleProfessional')}: {booking.professionalName ?? t('bookingsNew.anyProfessional')}
          </p>
        )}
        {availability.error ? (
          <ErrorState title={t('bookingsDetail.actionError')} error={availability.error} onRetry={() => void availability.refetch()} />
        ) : (
          <BookingSlotPicker
            slots={(availability.data ?? []).filter((slot) => slot.remainingCapacity > 0)}
            value={selected}
            onChange={setSelected}
            weekStart={weekStart}
            onWeekChange={changeWeek}
            canGoBack={weekStart > todayKey()}
            isLoading={availability.isLoading}
          />
        )}
        <ActionError error={reschedule.error} />
        <div className="flex gap-2">
          <Button variant="primary" className="flex-1" onClick={() => void confirm()} disabled={!selected} isLoading={reschedule.isPending}>
            <Icon name="CalendarCheck" size={16} />
            <span>{t('bookingsDetail.rescheduleConfirm')}</span>
          </Button>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            <Icon name="X" size={16} />
            <span>{t('bookingsDetail.close')}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

type DialogKind = 'cancel' | 'cancelSeries' | 'reschedule' | null;

interface BookingActionsProps {
  booking: Booking;
  /** Aviso corto tras una acción (se anuncia a lectores de pantalla). */
  onNotice: (message: string) => void;
  canEdit: boolean;
}

/**
 * Acciones de la reserva según su estado. Confirmar, completar y marcar inasistencia son un clic; cancelar pide
 * motivo y confirmación. El servidor decide qué transiciones son válidas (409 `invalid_transition`).
 */
export const BookingActions: React.FC<BookingActionsProps> = ({ booking, onNotice, canEdit }) => {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const update = useUpdateBookingStatus(booking.id);
  const cancelSeries = useCancelBookingSeries(booking.seriesId ?? '');
  const isOpen = OPEN_BOOKING_STATUSES.includes(booking.status);
  // Se toma al abrir la reserva; recargar la actualiza (el servidor vuelve a validar al cambiar el estado).
  const [openedAt] = useState(() => Date.now());
  const started = Date.parse(booking.startsAt) <= openedAt;

  if (!canEdit || (!isOpen)) return null;

  const run = async (status: 'confirmed' | 'completed' | 'no_show') => {
    try {
      await update.mutateAsync({ status });
      onNotice(t('bookingsDetail.statusSaved'));
    } catch {
      // El error queda en update.error y se muestra debajo de los botones.
    }
  };

  return (
    <section aria-labelledby="booking-actions" className="space-y-3">
      <h2 id="booking-actions" className="text-base font-semibold text-[var(--color-text)]">
        {t('bookingsDetail.actions')}
      </h2>
      <div className="flex flex-wrap gap-2">
        {booking.status === 'pending_confirmation' && (
          <Button variant="primary" onClick={() => void run('confirmed')} isLoading={update.isPending}>
            <Icon name="CircleCheck" size={16} />
            <span>{t('bookingsDetail.confirm')}</span>
          </Button>
        )}
        {booking.status === 'confirmed' && (
          <>
            <Button variant="primary" onClick={() => void run('completed')} disabled={!started} isLoading={update.isPending}>
              <Icon name="CheckCheck" size={16} />
              <span>{t('bookingsDetail.complete')}</span>
            </Button>
            <Button variant="outline" onClick={() => void run('no_show')} disabled={!started} isLoading={update.isPending}>
              <Icon name="UserX" size={16} />
              <span>{t('bookingsDetail.noShow')}</span>
            </Button>
          </>
        )}
        <Button variant="outline" onClick={() => setDialog('reschedule')}>
          <Icon name="CalendarClock" size={16} />
          <span>{t('bookingsDetail.reschedule')}</span>
        </Button>
        <Button variant="danger" onClick={() => setDialog('cancel')}>
          <Icon name="CalendarX" size={16} />
          <span>{t('bookingsDetail.cancel')}</span>
        </Button>
        {booking.seriesId && (
          <Button variant="danger" onClick={() => setDialog('cancelSeries')}>
            <Icon name="CalendarX2" size={16} />
            <span>{t('bookingsDetail.cancelSeries')}</span>
          </Button>
        )}
      </div>
      {booking.status === 'confirmed' && !started && <p className="text-xs text-[var(--color-text-muted)]">{t('bookingsDetail.afterStart')}</p>}
      <ActionError error={update.error} />

      {dialog === 'cancel' && (
        <ReasonDialog
          title={t('bookingsDetail.cancelTitle')}
          message={t('bookingsDetail.cancelMessage')}
          confirmLabel={t('bookingsDetail.cancel')}
          isLoading={update.isPending}
          error={update.error}
          onClose={() => setDialog(null)}
          onConfirm={(reason) =>
            void update.mutateAsync({ status: 'cancelled', reason }).then(
              () => {
                setDialog(null);
                onNotice(t('bookingsDetail.cancelledOk'));
              },
              () => undefined,
            )
          }
        />
      )}
      {dialog === 'cancelSeries' && (
        <ReasonDialog
          title={t('bookingsDetail.cancelSeriesTitle')}
          message={t('bookingsDetail.cancelSeriesMessage')}
          confirmLabel={t('bookingsDetail.cancelSeries')}
          isLoading={cancelSeries.isPending}
          error={cancelSeries.error}
          onClose={() => setDialog(null)}
          onConfirm={(reason) =>
            void cancelSeries.mutateAsync({ fromBookingId: booking.id, reason }).then(
              () => {
                setDialog(null);
                onNotice(t('bookingsDetail.seriesCancelledOk'));
              },
              () => undefined,
            )
          }
        />
      )}
      {dialog === 'reschedule' && (
        <RescheduleDialog
          booking={booking}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            onNotice(t('bookingsDetail.rescheduledOk'));
          }}
        />
      )}
    </section>
  );
};
