import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { v4 as uuidv4 } from 'uuid';
import { useNavigate } from 'react-router-dom';
import { AlertBanner, Button, Card, Checkbox, ErrorState, FormField, Icon, Input, SegmentedControl, Select, Skeleton, Textarea, type SegmentedOption } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { addDaysToKey, formatWhen, todayKey } from '@/shared/commerce/bookingTime';
import type { StoreBookingInfo } from '@/shared/commerce/types';
import { useStoreConfig } from '@/shared/commerce/hooks';
import { storePath } from '@/shared/navigation';
import { BookingQuoteSummary } from '@/shared/ui/commerce/molecules/BookingQuoteSummary';
import { QuantityStepper } from '@/shared/ui/commerce/molecules/QuantityStepper';
import { BookingSlotPicker } from '@/shared/ui/commerce/organisms/BookingSlotPicker';
import { bookingErrorView } from '../../hooks/booking/bookingErrors';
import {
  BOOKING_FORM_DEFAULTS,
  BOOKING_NOTES_MAX,
  BOOKING_OCCURRENCES,
  VENUE_ADDRESS,
  VENUE_CITY,
  VENUE_REFERENCE_MAX,
  createBookingFormSchema,
  normalizePhone,
  type BookingFormValues,
} from '../../hooks/booking/bookingForm';
import {
  useCreateBooking,
  useJoinWaitlist,
  useOpenBookingSession,
  useOpenWaitlistSession,
  useServiceAvailability,
  useServiceQuote,
} from '../../hooks/booking/useBookingApi';
import { useGoToBooking } from '../../hooks/booking/useBookingNavigation';
import { isDefinitiveRejection } from '../../hooks/booking/bookingRetry';

const WEEK_DAYS = 7;

interface BookingPanelProps {
  productId: string;
  productSlug: string;
  info: StoreBookingInfo;
  /** Conversación del asesor que abrió la ficha; se guarda en la reserva para atribuirla y avisar en el chat. */
  conversationId?: string | null;
}

/**
 * Reservar un servicio desde la ficha: personas, profesional, fecha y hora (solo lo que ofrece el servidor), datos
 * de contacto, cotización con impuestos y aceptación de la política de datos. La reserva nace únicamente de pulsar
 * «Reservar»; un horario lleno ofrece la lista de espera.
 */
export const BookingPanel: React.FC<BookingPanelProps> = ({ productId, productSlug, info, conversationId = null }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const goToBooking = useGoToBooking();
  const { data: config } = useStoreConfig();

  const [participants, setParticipants] = useState(1);
  const [professionalId, setProfessionalId] = useState('');
  const [weekStart, setWeekStart] = useState<string>(() => todayKey());
  const [selected, setSelected] = useState<string | null>(null);
  const [slotError, setSlotError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => uuidv4());

  const isEvent = info.kind === 'event';
  const schema = useMemo(() => createBookingFormSchema(t, { requiresVenue: isEvent }), [t, isEvent]);
  const form = useForm<BookingFormValues>({ resolver: zodResolver(schema), defaultValues: BOOKING_FORM_DEFAULTS });
  const repeat = useWatch({ control: form.control, name: 'repeat' });
  const occurrences = useWatch({ control: form.control, name: 'occurrences' });
  const { errors } = form.formState;

  const availability = useServiceAvailability({
    slug: productSlug,
    from: weekStart,
    to: addDaysToKey(weekStart, WEEK_DAYS - 1),
    participants,
    professionalId: professionalId || null,
  });
  const quote = useServiceQuote(productSlug, participants);
  const createBooking = useCreateBooking();
  const joinWaitlist = useJoinWaitlist();
  const openBookingSession = useOpenBookingSession();
  const openWaitlistSession = useOpenWaitlistSession();

  const slots = availability.data?.slots ?? [];
  const slot = slots.find((candidate) => candidate.startsAt === selected);
  const isWaitlist = slot?.canJoinWaitlist === true;
  const submitError = createBooking.error ?? joinWaitlist.error ?? openBookingSession.error ?? openWaitlistSession.error;
  const errorView = bookingErrorView(submitError, t);
  const isSubmitting = createBooking.isPending || joinWaitlist.isPending || openBookingSession.isPending || openWaitlistSession.isPending;

  // Cambiar personas o profesional puede invalidar el horario elegido: se vuelve a elegir.
  const changeParticipants = (value: number) => {
    setParticipants(value);
    setSelected(null);
  };
  const changeProfessional = (value: string) => {
    setProfessionalId(value);
    setSelected(null);
  };

  const resetAttempt = () => {
    createBooking.reset();
    joinWaitlist.reset();
    setNotice(null);
  };

  const onSubmit = async (values: BookingFormValues) => {
    if (!selected) {
      setSlotError(true);
      return;
    }
    if (!isWaitlist && !quote.data) {
      setNotice(t('storefront.booking.quotePending'));
      void quote.refetch();
      return;
    }
    resetAttempt();
    let created: Awaited<ReturnType<typeof createBooking.mutateAsync>> | undefined;
    const customer = { fullName: values.fullName, phone: normalizePhone(values.phone.trim()), email: values.email === '' ? null : values.email };
    try {
      if (isWaitlist) {
        const joined = await joinWaitlist.mutateAsync({
          slug: productSlug,
          idempotencyKey,
          body: {
            startsAt: selected,
            participants,
            professionalId: professionalId || null,
            customer,
            acceptedPrivacy: true,
            ...(conversationId ? { conversationId } : {}),
          },
        });
        await openWaitlistSession.mutateAsync({ id: joined.entry.id, token: joined.waitlistAccessToken });
        navigate(storePath.waitlist(joined.entry.id));
        return;
      }
      created = await createBooking.mutateAsync({
        idempotencyKey,
        body: {
          productId,
          startsAt: selected,
          participants,
          professionalId: professionalId || null,
          recurrence: values.repeat === 'none' ? null : { frequency: values.repeat, occurrences: values.occurrences },
          customer,
          notes: values.notes === '' ? null : values.notes,
          ...(isEvent
            ? { venue: { address: values.venueAddress, city: values.venueCity, reference: values.venueReference === '' ? null : values.venueReference } }
            : {}),
          acceptedPrivacy: true,
          ...(conversationId ? { conversationId } : {}),
        },
      });
      await openBookingSession.mutateAsync({ id: created.booking.id, token: created.bookingAccessToken });
      goToBooking(created.booking.id, created.paymentUrl);
    } catch (error) {
      // Solo un rechazo definitivo pide otra clave. Con un corte, un 5xx o la reserva ya creada se repite la misma: el
      // servidor devuelve la existente en lugar de duplicarla.
      if (!created && isDefinitiveRejection(error)) setIdempotencyKey(uuidv4());
      const view = bookingErrorView(error, t);
      if (view.refreshSlots) {
        setSelected(null);
        setNotice(view.message);
        void availability.refetch();
      }
    }
  };

  const repeatOptions: SegmentedOption<BookingFormValues['repeat']>[] = [
    { value: 'none', label: t('storefront.booking.repeatNone') },
    { value: 'weekly', label: t('storefront.booking.repeatWeekly') },
    { value: 'biweekly', label: t('storefront.booking.repeatBiweekly') },
  ];
  const submitLabel = isWaitlist
    ? t('storefront.booking.joinWaitlist')
    : isEvent
      ? t('storefront.booking.submitEvent')
      : info.paymentMode === 'online'
      ? t('storefront.booking.submitOnline')
      : info.paymentMode === 'deposit'
        ? t('storefront.booking.submitDeposit')
        : t('storefront.booking.submit');

  return (
    <Card className="p-4 sm:p-5">
      <section aria-labelledby="booking-panel-title" className="space-y-5">
      <div className="space-y-1">
        <h2 id="booking-panel-title" className="text-lg font-bold text-[var(--color-text)]">
          {t(isEvent ? 'storefront.booking.panelTitleEvent' : 'storefront.booking.panelTitle')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">{t('storefront.booking.duration', { minutes: info.durationMinutes })}</p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
        {(info.maxParticipantsPerBooking > 1 || info.professionals.length > 0) && (
          <div className="space-y-4">
            {info.maxParticipantsPerBooking > 1 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-[var(--color-text)]">{t('storefront.booking.people')}</span>
                <QuantityStepper quantity={participants} min={1} max={info.maxParticipantsPerBooking} onChange={changeParticipants} />
              </div>
            )}
            {info.professionals.length > 0 && (
              <FormField label={t('storefront.booking.professional')}>
                <Select
                  value={professionalId}
                  onChange={(event) => changeProfessional(event.target.value)}
                  options={[{ value: '', label: t('storefront.booking.anyProfessional') }, ...info.professionals.map((professional) => ({ value: professional.id, label: professional.name }))]}
                />
              </FormField>
            )}
          </div>
        )}

        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold text-[var(--color-text)]">{t('storefront.booking.stepDate')}</legend>
          {availability.error ? (
            <ErrorState title={t('storefront.booking.slotsError')} error={availability.error} onRetry={() => void availability.refetch()} />
          ) : (
            <BookingSlotPicker
              slots={slots}
              value={selected}
              onChange={(startsAt) => {
                setSelected(startsAt);
                setSlotError(false);
                resetAttempt();
              }}
              weekStart={weekStart}
              onWeekChange={(next) => {
                setWeekStart(next);
                setSelected(null);
                setSlotError(false);
                resetAttempt();
              }}
              canGoBack={weekStart > todayKey()}
              isLoading={availability.isLoading}
            />
          )}
          {slotError && (
            <p role="alert" className="text-sm font-medium text-[var(--color-danger-text)]">
              {t('storefront.booking.errSlot')}
            </p>
          )}
          {slot && (
            <p className="text-sm font-medium text-[var(--color-text)]" aria-live="polite">
              {t('storefront.booking.chosen', { when: formatWhen(slot.startsAt) })}
            </p>
          )}
          {isWaitlist && <AlertBanner variant="info" title={t('storefront.booking.waitlistHint')} />}
        </fieldset>

        {notice && <AlertBanner variant="warning" title={notice} />}

        <fieldset className="space-y-4">
          <legend className="mb-2 text-sm font-semibold text-[var(--color-text)]">{t('storefront.booking.stepDetails')}</legend>
          <FormField label={t('storefront.booking.fullName')} error={errors.fullName?.message} required>
            <Input autoComplete="name" {...form.register('fullName')} />
          </FormField>
          <FormField label={t('storefront.booking.phone')} hint={t('storefront.booking.phoneHint')} error={errors.phone?.message} required>
            <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="+57" {...form.register('phone')} />
          </FormField>
          <FormField label={t('storefront.booking.email')} error={errors.email?.message}>
            <Input type="email" autoComplete="email" {...form.register('email')} />
          </FormField>
          {isEvent && !isWaitlist && (
            <>
              <FormField label={t('storefront.booking.venueAddress')} error={errors.venueAddress?.message} required>
                <Input autoComplete="street-address" maxLength={VENUE_ADDRESS.max} {...form.register('venueAddress')} />
              </FormField>
              <FormField label={t('storefront.booking.venueCity')} error={errors.venueCity?.message} required>
                <Input autoComplete="address-level2" maxLength={VENUE_CITY.max} {...form.register('venueCity')} />
              </FormField>
              <FormField label={t('storefront.booking.venueReference')} hint={t('storefront.booking.venueReferenceHint')}>
                <Input maxLength={VENUE_REFERENCE_MAX} {...form.register('venueReference')} />
              </FormField>
            </>
          )}
          {!isWaitlist && (
            <FormField label={t('storefront.booking.notes')}>
              <Textarea rows={2} maxLength={BOOKING_NOTES_MAX} {...form.register('notes')} />
            </FormField>
          )}
        </fieldset>

        {info.allowsRecurrence && !isWaitlist && (
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-semibold text-[var(--color-text)]">{t('storefront.booking.repeat')}</legend>
            <SegmentedControl
              label={t('storefront.booking.repeat')}
              options={repeatOptions}
              value={repeat}
              onChange={(value) => form.setValue('repeat', value, { shouldDirty: true })}
            />
            {repeat !== 'none' && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[var(--color-text)]">{t('storefront.booking.occurrences')}</span>
                <QuantityStepper
                  quantity={occurrences}
                  min={BOOKING_OCCURRENCES.min}
                  max={BOOKING_OCCURRENCES.max}
                  onChange={(value) => form.setValue('occurrences', value, { shouldDirty: true })}
                />
              </div>
            )}
          </fieldset>
        )}

        {!isWaitlist && quote.isError && (
          <ErrorState
            title={t('storefront.booking.quoteError')}
            message={t('storefront.booking.quoteErrorDesc')}
            error={quote.error}
            onRetry={() => void quote.refetch()}
          />
        )}
        {!isWaitlist && !quote.data && !quote.isError && <Skeleton className="h-32 w-full rounded-2xl" />}
        {!isWaitlist && quote.data && (
          <div className="space-y-1">
            <BookingQuoteSummary
              totalCop={quote.data.totalCop}
              depositCop={quote.data.depositCop}
              balanceCop={quote.data.balanceCop}
              paymentMode={info.paymentMode}
              depositPercent={info.depositPercent}
            />
            {repeat !== 'none' && <p className="text-xs text-[var(--color-text-muted)]">{t('storefront.booking.totalPerOccurrence')}</p>}
            {isEvent && <p className="text-xs text-[var(--color-text-muted)]">{t('storefront.booking.priceFrom')}</p>}
          </div>
        )}

        <ul className="space-y-1 text-xs text-[var(--color-text-muted)]">
          {info.confirmationMode === 'manual' && <li>{t('storefront.booking.noteManual')}</li>}
          <li>{t('storefront.booking.noteCancel', { hours: info.cancellationWindowHours })}</li>
          {info.maxReschedulesPerBooking > 0 && (
            <li>{t('storefront.booking.noteReschedule', { hours: info.rescheduleWindowHours, max: info.maxReschedulesPerBooking })}</li>
          )}
        </ul>

        <div className="space-y-1">
          <Checkbox
            label={
              <>
                {t('storefront.booking.privacy')}{' '}
                {config?.privacyUrl ? (
                  <a href={config.privacyUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--color-primary)] underline underline-offset-2">
                    {t('storefront.booking.privacyLink')}
                  </a>
                ) : null}
              </>
            }
            error={Boolean(errors.acceptedPrivacy)}
            {...form.register('acceptedPrivacy')}
          />
          {errors.acceptedPrivacy && (
            <p role="alert" className="text-xs font-medium text-[var(--color-danger-text)]">
              {errors.acceptedPrivacy.message}
            </p>
          )}
        </div>

        {submitError && errorView.message === null && (
          <ErrorState title={t('storefront.booking.errGeneric')} message={t('storefront.booking.errGenericDesc')} error={submitError} />
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          isLoading={isSubmitting}
          disabled={isSubmitting || (!isWaitlist && quote.isError)}
        >
          <Icon name={isWaitlist ? 'Hourglass' : 'CalendarCheck'} size={18} />
          <span>{submitLabel}</span>
        </Button>
      </form>
      </section>
    </Card>
  );
};
