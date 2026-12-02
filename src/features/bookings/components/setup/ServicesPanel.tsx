import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { AlertBanner, Badge, Button, Card, Checkbox, Dialog, EmptyState, ErrorState, FormField, Icon, IconButton, Input, Select, Skeleton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useProfessionals } from '../../api/useAgendaData';
import { useAllServices, useSaveService, useStorePaymentStatus, type BookableServiceRow } from '../../api/useAgendaSetup';
import { DEFAULT_DEPOSIT_PERCENT, DEPOSIT_PERCENTS, EVENT_OWN_HOURS_INTERVAL, EVENT_PRESET, ONLINE_PAYMENT_MODES, PAYMENT_MODES, SERVICE_FIELDS, SERVICE_KINDS, SERVICE_RANGES } from '../../model/setup.constants';
import { WEEKDAYS, cloneWeek, validateWeeklyHours, type DayHours } from '../../model/agendaForms';
import { SetupSaveError } from './SetupSaveError';
import { WeeklyHoursEditor } from './WeeklyHoursEditor';

const rangeOf = (key: keyof typeof SERVICE_RANGES, message: string) => z.number({ message }).int(message).min(SERVICE_RANGES[key].min, message).max(SERVICE_RANGES[key].max, message);

const createSchema = (t: ReturnType<typeof useTranslation>['t']) => {
  const range = t('bookingsSetup.services.errRange');
  return z
    .object({
      isEnabled: z.boolean(),
      kind: z.enum(SERVICE_KINDS),
      durationMinutes: rangeOf('durationMinutes', range),
      bufferMinutes: rangeOf('bufferMinutes', range),
      capacityPerSlot: rangeOf('capacityPerSlot', range),
      maxParticipantsPerBooking: rangeOf('maxParticipantsPerBooking', range),
      paymentMode: z.enum(PAYMENT_MODES),
      depositPercent: z.number().nullable(),
      professionalIds: z.array(z.string()),
      allowsRecurrence: z.boolean(),
    })
    .refine((value) => value.maxParticipantsPerBooking <= value.capacityPerSlot, { path: [SERVICE_FIELDS.maxParticipants], message: t('bookingsSetup.services.errMaxParticipants') })
    .refine((value) => value.paymentMode !== 'deposit' || (value.depositPercent !== null && DEPOSIT_PERCENTS.some((percent) => percent === value.depositPercent)), {
      path: [SERVICE_FIELDS.depositPercent],
      message: t('bookingsSetup.services.errDeposit'),
    });
};

type FormValues = z.infer<ReturnType<typeof createSchema>>;

interface ServiceFormProps {
  service: BookableServiceRow;
  onDone: () => void;
  onCancel: () => void;
}

const ServiceForm: React.FC<ServiceFormProps> = ({ service, onDone, onCancel }) => {
  const { t } = useTranslation();
  const save = useSaveService();
  const professionals = useProfessionals();
  const payments = useStorePaymentStatus();
  const schema = useMemo(() => createSchema(t), [t]);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      isEnabled: service.isEnabled,
      kind: service.kind ?? 'appointment',
      durationMinutes: service.durationMinutes,
      bufferMinutes: service.bufferMinutes,
      capacityPerSlot: service.capacityPerSlot,
      maxParticipantsPerBooking: service.maxParticipantsPerBooking,
      paymentMode: service.paymentMode,
      depositPercent: service.depositPercent ?? (service.paymentMode === 'deposit' ? DEFAULT_DEPOSIT_PERCENT : null),
      professionalIds: service.professionalIds,
      allowsRecurrence: service.allowsRecurrence,
    },
  });
  const { errors } = form.formState;
  // Horario propio del servicio (null = el del negocio). Vive fuera del formulario, igual que el semanal de los ajustes.
  const [ownHours, setOwnHours] = useState<DayHours[] | null>(service.ownHours ? cloneWeek(service.ownHours) : null);
  const kind = useWatch({ control: form.control, name: 'kind' });
  const isEvent = kind === 'event';
  const hoursIssue = ownHours ? validateWeeklyHours(ownHours) : null;
  const paymentMode = useWatch({ control: form.control, name: 'paymentMode' });
  const depositPercent = useWatch({ control: form.control, name: 'depositPercent' });
  const online = ONLINE_PAYMENT_MODES.includes(paymentMode);
  const onlineProviderConnected = payments.data ? payments.data.providers.some((provider) => provider.status === 'connected') : true;
  const paymentUnavailable = online && !onlineProviderConnected;
  const paymentHint =
    paymentMode === 'none'
      ? t('bookingsSetup.services.paymentHint.none')
      : paymentMode === 'on_site'
        ? t('bookingsSetup.services.paymentHint.on_site')
        : paymentMode === 'online'
          ? t('bookingsSetup.services.paymentHint.online')
          : t('bookingsSetup.services.paymentHint.deposit', { percent: depositPercent ?? DEFAULT_DEPOSIT_PERCENT });
  const activePros = (professionals.data ?? []).filter((professional) => professional.isActive || service.professionalIds.includes(professional.id));

  const submit = form.handleSubmit(async (values) => {
    if (hoursIssue) return;
    try {
      await save.mutateAsync({
        productId: service.productId,
        body: {
          ...values,
          depositPercent: values.paymentMode === 'deposit' ? values.depositPercent : null,
          // El contrato no admite repetir la cita con cobro en línea ni repetir un evento.
          allowsRecurrence: ONLINE_PAYMENT_MODES.includes(values.paymentMode) || values.kind === 'event' ? false : values.allowsRecurrence,
          ownHours,
        },
      });
      onDone();
    } catch {
      // El error queda en save.error y se muestra en el diálogo.
    }
  });

  const numberField = (name: 'durationMinutes' | 'bufferMinutes' | 'capacityPerSlot' | 'maxParticipantsPerBooking', label: string, hint?: string) => (
    <FormField label={label} hint={hint} error={errors[name]?.message}>
      <Input type="number" inputMode="numeric" {...form.register(name, { valueAsNumber: true })} />
    </FormField>
  );

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      {payments.isSuccess && !onlineProviderConnected && (
        <AlertBanner variant="warning" title={t('bookingsSetup.services.errPaymentNotConfigured')} />
      )}
      <Switch label={t('bookingsSetup.services.isEnabled')} {...form.register('isEnabled')} />
      <FormField label={t('bookingsSetup.services.kind')} hint={t(`bookingsSetup.services.kindHint.${kind}`)}>
        <Select options={SERVICE_KINDS.map((value) => ({ value, label: t(`bookingsSetup.services.kindOption.${value}`) }))} {...form.register('kind')} />
      </FormField>
      <div className={RESPONSIVE_GRID.form}>
        {numberField('durationMinutes', t('bookingsSetup.services.duration'))}
        {numberField('bufferMinutes', t('bookingsSetup.services.buffer'))}
        {numberField('capacityPerSlot', t('bookingsSetup.services.capacity'), t('bookingsSetup.services.capacityHint'))}
        {numberField('maxParticipantsPerBooking', t('bookingsSetup.services.maxParticipants'))}
        <FormField
          label={t('bookingsSetup.services.paymentMode')}
          hint={paymentHint}
          error={paymentUnavailable ? t('bookingsSetup.services.errPaymentNotConfigured') : undefined}
        >
          <Select
            options={PAYMENT_MODES.map((mode) => ({
              value: mode,
              label: t(`bookingsSetup.services.payment.${mode}`),
              disabled: ONLINE_PAYMENT_MODES.includes(mode) && !onlineProviderConnected,
            }))}
            {...form.register('paymentMode', {
              onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
                if (event.target.value === 'deposit' && form.getValues('depositPercent') === null) {
                  form.setValue('depositPercent', DEFAULT_DEPOSIT_PERCENT, { shouldDirty: true, shouldValidate: true });
                }
              },
            })}
          />
        </FormField>
        {paymentMode === 'deposit' && (
          <FormField label={t('bookingsSetup.services.depositPercent')} htmlFor={SERVICE_FIELDS.depositPercent} error={errors.depositPercent?.message}>
            <Controller
              control={form.control}
              name="depositPercent"
              render={({ field }) => (
                <Select
                  id={field.name}
                  value={String(field.value ?? DEFAULT_DEPOSIT_PERCENT)}
                  onChange={(event) => field.onChange(Number(event.target.value))}
                  options={DEPOSIT_PERCENTS.map((percent) => ({ value: String(percent), label: `${percent} %` }))}
                />
              )}
            />
          </FormField>
        )}
      </div>

      <fieldset className="space-y-1">
        <legend className="text-sm font-medium text-[var(--color-text)]">{t('bookingsSetup.services.professionals')}</legend>
        <p className="text-xs text-[var(--color-text-muted)]">{t('bookingsSetup.services.professionalsHint')}</p>
        {activePros.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('bookingsSetup.services.noProfessionals')}</p>
        ) : (
          <Controller
            control={form.control}
            name="professionalIds"
            render={({ field }) => (
              <>
                {activePros.map((professional) => (
                  <Checkbox
                    key={professional.id}
                    label={professional.name}
                    checked={field.value.includes(professional.id)}
                    onChange={(event) => field.onChange(event.target.checked ? [...field.value, professional.id] : field.value.filter((id) => id !== professional.id))}
                  />
                ))}
              </>
            )}
          />
        )}
      </fieldset>

      {!isEvent && (
        <Switch
          label={t('bookingsSetup.services.allowsRecurrence')}
          description={t('bookingsSetup.services.recurrenceHint')}
          disabled={online}
          {...form.register('allowsRecurrence')}
        />
      )}

      <div className="space-y-2">
        <Switch
          label={t('bookingsSetup.services.ownHours')}
          description={t('bookingsSetup.services.ownHoursHint')}
          checked={ownHours !== null}
          onChange={(event) =>
            setOwnHours(event.target.checked ? WEEKDAYS.map((weekday) => ({ weekday, intervals: [{ ...EVENT_OWN_HOURS_INTERVAL }] })) : null)
          }
        />
        {ownHours && <WeeklyHoursEditor value={ownHours} onChange={setOwnHours} />}
        {hoursIssue && <p role="alert" className="text-xs text-[var(--color-danger-text)]">{t('bookingsSetup.services.errOwnHours')}</p>}
      </div>

      <SetupSaveError error={save.error} />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          <Icon name="X" size={16} />
          <span>{t('bookingsSetup.common.cancel')}</span>
        </Button>
        <Button type="submit" isLoading={save.isPending} disabled={paymentUnavailable}>
          <Icon name="Save" size={16} />
          <span>{t('bookingsSetup.common.save')}</span>
        </Button>
      </div>
    </form>
  );
};

interface ServicesPanelProps {
  canEdit: boolean;
}

/** Productos del catálogo y su configuración de reserva. Solo los que tienen la reserva activa aparecen en la tienda. */
export const ServicesPanel: React.FC<ServicesPanelProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useAllServices();
  const [editing, setEditing] = useState<BookableServiceRow | null>(null);
  const [notice, setNotice] = useState('');
  const save = useSaveService();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [isBulking, setIsBulking] = useState(false);
  const [bulkFailed, setBulkFailed] = useState(0);

  const toggleSelected = (productId: string, checked: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) next.add(productId);
      else next.delete(productId);
      return next;
    });

  /** Activa como evento, uno por uno, los servicios elegidos; el servidor valida cada uno y los que fallen se cuentan. */
  const activateAsEvents = async () => {
    const ids = [...selected];
    setIsBulking(true);
    setNotice('');
    let failed = 0;
    for (const productId of ids) {
      try {
        await save.mutateAsync({ productId, body: { ...EVENT_PRESET, professionalIds: [] } });
      } catch {
        failed += 1;
      }
    }
    setBulkFailed(failed);
    setSelected(new Set());
    setIsBulking(false);
    setNotice(t('bookingsSetup.services.bulkDone', { done: ids.length - failed, total: ids.length }));
  };

  return (
    <section aria-labelledby="services-title" className="space-y-4">
      <div>
        <h2 id="services-title" className="text-lg font-bold text-[var(--color-text)]">
          {t('bookingsSetup.services.title')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">{t('bookingsSetup.services.subtitle')}</p>
      </div>
      {!canEdit && <AlertBanner variant="info" title={t('bookingsSetup.common.readOnly')} />}

      <p role="status" aria-live="polite" className="text-sm font-medium text-[var(--color-success-text)]">
        {notice}
      </p>

      {canEdit && (data ?? []).length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[var(--color-text-muted)]">{t('bookingsSetup.services.bulkHint')}</p>
          <Button data-write onClick={() => void activateAsEvents()} disabled={selected.size === 0 || isBulking} isLoading={isBulking}>
            <Icon name="CalendarDays" size={16} />
            <span>{t('bookingsSetup.services.bulkAction', { count: selected.size })}</span>
          </Button>
        </div>
      )}
      {bulkFailed > 0 && <AlertBanner variant="warning" title={t('bookingsSetup.services.bulkFailed', { count: bulkFailed })} />}

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} title={t('bookingsSetup.common.loadError')} message={t('bookingsSetup.common.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : (data ?? []).length === 0 ? (
        <EmptyState headingLevel="h3" title={t('bookingsSetup.services.emptyTitle')} description={t('bookingsSetup.services.emptyDesc')} />
      ) : (
        <ul className={RESPONSIVE_GRID.entity}>
          {(data ?? []).map((service) => (
            <li key={service.productId}>
              <Card className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 truncate text-sm font-semibold text-[var(--color-text)]" title={service.productName}>
                      {service.productName}
                    </h3>
                    <Badge variant={service.isEnabled ? 'success' : 'neutral'} className="shrink-0 font-medium">
                      {service.isEnabled ? t('bookingsSetup.services.enabled') : t('bookingsSetup.services.disabled')}
                    </Badge>
                  </div>
                  {service.kind === 'event' && <Badge variant="info" className="font-medium">{t('bookingsSetup.services.kindOption.event')}</Badge>}
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {t('bookingsSetup.services.summary', { minutes: service.durationMinutes, capacity: service.capacityPerSlot })}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">{t(`bookingsSetup.services.payment.${service.paymentMode}`)}</p>
                </div>
                {canEdit && (
                  <div className="flex items-center justify-between gap-2">
                    <Checkbox
                      label={t('bookingsSetup.services.select', { name: service.productName })}
                      checked={selected.has(service.productId)}
                      onChange={(event) => toggleSelected(service.productId, event.target.checked)}
                    />
                    <IconButton
                      variant="outline"
                      data-write
                      aria-label={t('bookingsSetup.services.editOf', { name: service.productName })}
                      title={t('bookingsSetup.services.editOf', { name: service.productName })}
                      icon={<Icon name="Pencil" size={16} />}
                      onClick={() => {
                        setNotice('');
                        setEditing(service);
                      }}
                    />
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {canEdit && editing && (
        <Dialog isOpen onClose={() => setEditing(null)} title={t('bookingsSetup.services.dialogTitle', { name: editing.productName })} maxWidth="lg" dismissible={false}>
          <ServiceForm
            service={editing}
            onCancel={() => setEditing(null)}
            onDone={() => {
              setEditing(null);
              setNotice(t('bookingsSetup.services.saved'));
            }}
          />
        </Dialog>
      )}
    </section>
  );
};
