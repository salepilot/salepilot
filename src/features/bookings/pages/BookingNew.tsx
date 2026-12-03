import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import { AlertBanner, Button, DetailHeader, Card, EmptyState, ErrorState, FormField, Icon, Input, MoneyText, SegmentedControl, Select, Skeleton, Textarea, type SegmentedOption } from '@/shared/ui';
import { useTranslation, translateKey } from '@/shared/i18n';
import { addDaysToKey, formatWhen, isDateKey, minutesOfDay, todayKey } from '@/shared/commerce/bookingTime';
import { BOOKING_EMAIL, BOOKING_NOTES_MAX, VENUE_FIELDS, isValidBookingPhone, normalizePhone } from '@/shared/commerce/bookingCustomer';
import { BOOKING_PAYMENT_MODE_LABEL } from '@/shared/commerce/bookingLabels';
import { panelPath } from '@/shared/navigation';
import { QuantityStepper } from '@/shared/ui/commerce/molecules/QuantityStepper';
import { BookingSlotPicker } from '@/shared/ui/commerce/organisms/BookingSlotPicker';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { BOOKING_NEW_PARAMS, RESCHEDULE_WEEK_DAYS } from '../api/bookings.constants';
import { useCreateBookingFromPanel, useEnabledServices, useProfessionals } from '../api/useAgendaData';
import { usePanelAvailability } from '../api/useBookings';

const OCCURRENCES = { min: 2, max: 12 } as const;

type Repeat = 'none' | 'weekly' | 'biweekly';

const VENUE_ADDRESS_MIN = 5;
const VENUE_CITY_MIN = 2;

const createSchema = (t: ReturnType<typeof useTranslation>['t'], requiresVenue: boolean) =>
  z
    .object({
    fullName: z.string().trim().min(2, t('bookingsNew.errName')),
    phone: z.string().refine(isValidBookingPhone, t('bookingsNew.errPhone')),
    email: z.string().trim().refine((value) => value === '' || BOOKING_EMAIL.test(value), t('bookingsNew.errEmail')),
    notes: z.string().trim().max(BOOKING_NOTES_MAX),
    venueAddress: z.string().trim().max(200),
    venueCity: z.string().trim().max(80),
    venueReference: z.string().trim().max(120),
  })
  .superRefine((value, context) => {
    if (!requiresVenue) return;
    if (value.venueAddress.length < VENUE_ADDRESS_MIN) context.addIssue({ code: 'custom', path: [VENUE_FIELDS.address], message: t('bookingsNew.errVenueAddress') });
    if (value.venueCity.length < VENUE_CITY_MIN) context.addIssue({ code: 'custom', path: [VENUE_FIELDS.city], message: t('bookingsNew.errVenueCity') });
  });

type FormValues = z.infer<ReturnType<typeof createSchema>>;
const DEFAULTS: FormValues = { fullName: '', phone: '', email: '', notes: '', venueAddress: '', venueCity: '', venueReference: '' };

const unavailableDates = (error: ApiError): string => {
  const raw = error.details?.['unavailable'];
  if (!Array.isArray(raw)) return '';
  // El servidor es input externo: un texto que no es fecha no debe romper la pantalla.
  const isValidDate = (item: unknown): item is string => typeof item === 'string' && !Number.isNaN(Date.parse(item));
  return raw.filter(isValidDate).map(formatWhen).join('; ');
};

/** Crear una reserva a mano (por teléfono o en el local). El servidor decide si el horario existe. */
export const BookingNew: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const services = useEnabledServices();
  const professionals = useProfessionals();
  const create = useCreateBookingFromPanel();

  // Prefill desde un hueco vacío del calendario: el día fija la semana y la hora intenta elegir el primer horario.
  const prefillDay = searchParams.get(BOOKING_NEW_PARAMS.day);
  const prefillHourRaw = searchParams.get(BOOKING_NEW_PARAMS.hour);
  const initialDay = prefillDay && isDateKey(prefillDay) ? prefillDay : null;
  const initialHour =
    prefillHourRaw !== null && Number.isInteger(Number(prefillHourRaw)) && Number(prefillHourRaw) >= 0 && Number(prefillHourRaw) <= 23
      ? Number(prefillHourRaw)
      : null;

  const [productId, setProductId] = useState('');
  const [participants, setParticipants] = useState(1);
  const [professionalId, setProfessionalId] = useState('');
  const [weekStart, setWeekStart] = useState<string>(() => initialDay ?? todayKey());
  const [selected, setSelected] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [occurrences, setOccurrences] = useState(4);
  const [slotError, setSlotError] = useState(false);
  const [serviceError, setServiceError] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => uuidv4());
  const [heading, setHeading] = useState<HTMLHeadingElement | null>(null);

  const service = services.data?.find((candidate) => candidate.productId === productId);
  const isEvent = service?.kind === 'event';
  const schema = useMemo(() => createSchema(t, isEvent), [t, isEvent]);
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULTS });
  const { errors } = form.formState;
  useWatch({ control: form.control });

  const servicePros = (professionals.data ?? []).filter((professional) => professional.isActive && (service?.professionalIds ?? []).includes(professional.id));

  const availability = usePanelAvailability({
    productId,
    from: weekStart,
    to: addDaysToKey(weekStart, RESCHEDULE_WEEK_DAYS - 1),
    participants,
    professionalId: professionalId || null,
    excludeBookingId: null,
  });

  // Prefill de hora: cuando llegan los horarios y aún no se eligió ninguno, se propone el primero a partir de esa hora.
  const pendingHourRef = useRef<number | null>(initialHour);
  useEffect(() => {
    if (selected || pendingHourRef.current == null) return;
    const target = (availability.data ?? []).find(
      (slot) => Math.floor(minutesOfDay(slot.startsAt) / 60) >= (pendingHourRef.current ?? 0),
    );
    if (target) {
      setSelected(target.startsAt);
      pendingHourRef.current = null;
    }
  }, [availability.data, selected]);

  useEffect(() => {
    document.title = t('bookingsNew.documentTitle', { app: t('common.appName') });
    heading?.focus({ preventScroll: true });
  }, [heading, t]);

  const changeService = (value: string) => {
    setProductId(value);
    setParticipants(1);
    setProfessionalId('');
    setSelected(null);
    setRepeat('none');
    setServiceError(false);
    create.reset();
  };

  const onSubmit = async (values: FormValues) => {
    if (!service) return setServiceError(true);
    if (!selected) return setSlotError(true);
    try {
      const created = await create.mutateAsync({
        idempotencyKey,
        body: {
          productId: service.productId,
          startsAt: selected,
          participants,
          professionalId: professionalId || null,
          recurrence: repeat === 'none' ? null : { frequency: repeat, occurrences },
          customer: { fullName: values.fullName, phone: normalizePhone(values.phone.trim()), email: values.email === '' ? null : values.email },
          notes: values.notes === '' ? null : values.notes,
          ...(isEvent
            ? { venue: { address: values.venueAddress, city: values.venueCity, reference: values.venueReference === '' ? null : values.venueReference } }
            : {}),
        },
      });
      navigate(panelPath.booking(created.id));
    } catch (error) {
      // Un rechazo definitivo del servidor no se reintenta con la misma clave; un fallo de red sí.
      if (error instanceof ApiError) {
        setIdempotencyKey(uuidv4());
        if (['slot_unavailable', 'series_slot_unavailable', 'outside_booking_window'].includes(error.code)) {
          setSelected(null);
          void availability.refetch();
        }
      }
    }
  };

  const repeatOptions: SegmentedOption<Repeat>[] = [
    { value: 'none', label: t('bookingsNew.repeatNone') },
    { value: 'weekly', label: t('bookingsNew.repeatWeekly') },
    { value: 'biweekly', label: t('bookingsNew.repeatBiweekly') },
  ];

  const apiError = create.error instanceof ApiError ? create.error : null;
  const businessMessage =
    apiError?.code === 'slot_unavailable'
      ? t('bookingsNew.errSlotUnavailable')
      : apiError?.code === 'series_slot_unavailable'
        ? t('bookingsNew.errSeries', { dates: unavailableDates(apiError) })
        : apiError?.code === 'outside_booking_window'
          ? t('bookingsNew.errOutsideWindow')
          : apiError?.code === 'recurrence_outside_horizon'
            ? t('bookingsNew.errRecurrenceHorizon')
            : apiError?.code === 'recurrence_not_allowed'
              ? t('bookingsNew.errRecurrenceNotAllowed')
              : apiError?.code === 'recurrence_requires_on_site_payment'
                ? t('bookingsNew.errRecurrencePayment')
                : apiError?.code === 'service_not_bookable'
                  ? t('bookingsNew.errServiceNotBookable')
                  : null;

  const header = (
    <DetailHeader
      headingRef={setHeading}
      title={t('bookingsNew.title')}
      backFallback={panelPath.bookings()}
      backLabel={t('bookingsNew.back')}
      subtitle={t('bookingsNew.subtitle')}
    />

  );

  if (services.isLoading) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6`} role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {header}
        <div className={RESPONSIVE_GRID.form}>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-11 w-full rounded-xl sm:w-48" />
      </div>
    );
  }

  if (services.error) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6`}>
        {header}
        <ErrorState error={services.error} title={t('bookings.loadError')} message={t('bookings.loadErrorDesc')} onRetry={() => void services.refetch()} />
      </div>
    );
  }

  if ((services.data ?? []).length === 0) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6`}>
        {header}
        <EmptyState
          headingLevel="h2"
          title={t('bookingsNew.noServicesTitle')}
          description={t('bookingsNew.noServicesDesc')}
          actionLabel={t('bookingsNew.configureServices')}
          actionIcon={<Icon name="Settings" size={14} />}
          onAction={() => navigate(`${panelPath.bookings()}?tab=services`)}
        />
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      {header}

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-semibold text-[var(--color-text)]">{t('bookingsNew.serviceSection')}</h2>
        <FormField label={t('bookingsNew.service')} error={serviceError ? t('bookingsNew.errService') : undefined} required>
          <Select
            value={productId}
            onChange={(event) => changeService(event.target.value)}
            options={[{ value: '', label: t('bookingsNew.servicePlaceholder') }, ...(services.data ?? []).map((item) => ({ value: item.productId, label: item.productName }))]}
          />
        </FormField>
        {service && service.maxParticipantsPerBooking > 1 && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-[var(--color-text)]">{t('bookingsNew.people')}</span>
            <QuantityStepper
              quantity={participants}
              min={1}
              max={service.maxParticipantsPerBooking}
              onChange={(value) => {
                setParticipants(value);
                setSelected(null);
              }}
            />
          </div>
        )}
        {servicePros.length > 0 && (
          <FormField label={t('bookingsNew.professional')}>
            <Select
              value={professionalId}
              onChange={(event) => {
                setProfessionalId(event.target.value);
                setSelected(null);
              }}
              options={[{ value: '', label: t('bookingsNew.anyProfessional') }, ...servicePros.map((professional) => ({ value: professional.id, label: professional.name }))]}
            />
          </FormField>
        )}
        {service && (
          <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--color-text-muted)]">{t('bookingsNew.duration')}</span>
              <span className="font-medium text-[var(--color-text)]">{t('bookingsNew.durationValue', { minutes: service.durationMinutes })}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--color-text-muted)]">{t('bookingsNew.paymentMode')}</span>
              <span className="font-medium text-[var(--color-text)]">{translateKey(BOOKING_PAYMENT_MODE_LABEL[service.paymentMode])}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <span className="font-medium text-[var(--color-text)]">{t('bookingsNew.estimatedTotal')}</span>
              <MoneyText amount={service.priceCop * participants} mode="exact" size="md" className="font-bold" />
            </div>
            {service.paymentMode === 'none' && <p className="text-xs text-[var(--color-text-muted)]">{t('bookingsNew.noChargeHint')}</p>}
            {repeat !== 'none' && <p className="text-xs text-[var(--color-text-muted)]">{t('bookingsNew.totalPerOccurrence')}</p>}
          </div>
        )}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-base font-semibold text-[var(--color-text)]">{t('bookingsNew.dateSection')}</h2>
        {!service ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('bookingsNew.chooseServiceFirst')}</p>
        ) : availability.error ? (
          <ErrorState error={availability.error} title={t('bookings.loadError')} onRetry={() => void availability.refetch()} />
        ) : (
          <BookingSlotPicker
            slots={availability.data ?? []}
            value={selected}
            onChange={(startsAt) => {
              setSelected(startsAt);
              setSlotError(false);
              create.reset();
            }}
            weekStart={weekStart}
            onWeekChange={(next) => {
              setWeekStart(next);
              setSelected(null);
              setSlotError(false);
              create.reset();
            }}
            canGoBack={weekStart > todayKey()}
            isLoading={availability.isLoading}
          />
        )}
        {slotError && (
          <p role="alert" className="text-sm font-medium text-[var(--color-danger-text)]">
            {t('bookingsNew.errSlot')}
          </p>
        )}
        {selected && (
          <p className="text-sm font-medium text-[var(--color-text)]" aria-live="polite">
            {t('bookingsNew.chosen', { when: formatWhen(selected) })}
          </p>
        )}
        {service?.allowsRecurrence && (
          <div className="space-y-3 pt-3">
            <SegmentedControl label={t('bookingsNew.repeat')} options={repeatOptions} value={repeat} onChange={setRepeat} />
            {repeat !== 'none' && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[var(--color-text)]">{t('bookingsNew.occurrences')}</span>
                <QuantityStepper quantity={occurrences} min={OCCURRENCES.min} max={OCCURRENCES.max} onChange={setOccurrences} />
              </div>
            )}
          </div>
        )}
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-semibold text-[var(--color-text)]">{t('bookingsNew.customerSection')}</h2>
        <FormField label={t('bookingsNew.fullName')} error={errors.fullName?.message} required>
          <Input autoComplete="off" {...form.register('fullName')} />
        </FormField>
        <FormField label={t('bookingsNew.phone')} hint={t('bookingsNew.phoneHint')} error={errors.phone?.message} required>
          <Input type="tel" inputMode="tel" placeholder="+57" autoComplete="off" {...form.register('phone')} />
        </FormField>
        <FormField label={t('bookingsNew.email')} error={errors.email?.message}>
          <Input type="email" autoComplete="off" {...form.register('email')} />
        </FormField>
        {isEvent && (
          <>
            <FormField label={t('bookingsNew.venueAddress')} error={errors.venueAddress?.message} required>
              <Input autoComplete="off" maxLength={200} {...form.register('venueAddress')} />
            </FormField>
            <FormField label={t('bookingsNew.venueCity')} error={errors.venueCity?.message} required>
              <Input autoComplete="off" maxLength={80} {...form.register('venueCity')} />
            </FormField>
            <FormField label={t('bookingsNew.venueReference')}>
              <Input autoComplete="off" maxLength={120} {...form.register('venueReference')} />
            </FormField>
          </>
        )}
        <FormField label={t('bookingsNew.notes')}>
          <Textarea rows={2} maxLength={BOOKING_NOTES_MAX} {...form.register('notes')} />
        </FormField>
      </Card>

      {service && (service.paymentMode === 'online' || service.paymentMode === 'deposit') && (
        <AlertBanner variant="info" title={t('bookingsNew.paymentPendingTitle')}>
          <p className="text-sm">{t('bookingsNew.paymentPendingDesc')}</p>
        </AlertBanner>
      )}

      {businessMessage && <AlertBanner variant="warning" title={businessMessage} />}
      {create.error && !businessMessage && <ErrorState title={t('bookingsNew.errGeneric')} message={t('bookingsNew.errGenericDesc')} error={create.error} />}

      <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={create.isPending} disabled={create.isPending}>
        <Icon name="CalendarCheck" size={18} />
        <span>{t('bookingsNew.submit')}</span>
      </Button>
    </form>
  );
};
