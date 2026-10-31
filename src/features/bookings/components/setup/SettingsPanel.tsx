import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { AlertBanner, Button, Card, ErrorState, FormField, Icon, Input, Select, Skeleton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isoWeekdayName } from '@/shared/commerce/bookingTime';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useBookingSettings, useSaveBookingSettings, type BookingSettings } from '../../api/useAgendaSetup';
import { cloneClosures, cloneWeek, validateClosures, validateWeeklyHours, type ClosureInput, type DayHours } from '../../model/agendaForms';
import { CONFIRMATION_MODES, RULE_RANGES, SLOT_INTERVALS } from '../../model/setup.constants';
import { ClosuresEditor } from './ClosuresEditor';
import { SetupSaveError } from './SetupSaveError';
import { WeeklyHoursEditor } from './WeeklyHoursEditor';

const rangeOf = (key: keyof typeof RULE_RANGES, message: string) => z.number({ message }).int(message).min(RULE_RANGES[key].min, message).max(RULE_RANGES[key].max, message);

const createSchema = (t: ReturnType<typeof useTranslation>['t']) => {
  const message = t('bookingsSetup.settings.errNumber');
  return z.object({
    slotIntervalMinutes: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20), z.literal(30), z.literal(60)], { message }),
    leadTimeMinutes: rangeOf('leadTimeMinutes', message),
    horizonDays: rangeOf('horizonDays', message),
    confirmationMode: z.enum(CONFIRMATION_MODES),
    cancellationWindowHours: rangeOf('cancellationWindowHours', message),
    rescheduleWindowHours: rangeOf('rescheduleWindowHours', message),
    maxReschedulesPerBooking: rangeOf('maxReschedulesPerBooking', message),
    paymentHoldMinutes: rangeOf('paymentHoldMinutes', message),
    waitlistEnabled: z.boolean(),
    waitlistOfferMinutes: rangeOf('waitlistOfferMinutes', message),
  });
};

type RulesValues = z.infer<ReturnType<typeof createSchema>>;

interface SettingsFormProps {
  settings: BookingSettings;
  canEdit: boolean;
  onReload: () => void;
  /** El aviso de éxito vive fuera: al guardar llega la versión nueva y este formulario se vuelve a montar. */
  onSaved: () => void;
  onEdit: () => void;
}

const SettingsForm: React.FC<SettingsFormProps> = ({ settings, canEdit, onReload, onSaved, onEdit }) => {
  const { t } = useTranslation();
  const save = useSaveBookingSettings();
  const schema = useMemo(() => createSchema(t), [t]);
  const form = useForm<RulesValues>({ resolver: zodResolver(schema), defaultValues: settings });
  const { errors } = form.formState;
  const [weeklyHours, setWeeklyHours] = useState<DayHours[]>(() => cloneWeek(settings.weeklyHours));
  const [closures, setClosures] = useState<ClosureInput[]>(() => cloneClosures(settings.closures));
  const [localIssue, setLocalIssue] = useState('');

  const submit = form.handleSubmit(async (values) => {
    onEdit();
    const hoursIssue = validateWeeklyHours(weeklyHours);
    if (hoursIssue) {
      const day = isoWeekdayName(hoursIssue.weekday);
      return setLocalIssue(t(hoursIssue.kind === 'order' ? 'bookingsSetup.hours.errOrder' : 'bookingsSetup.hours.errOverlap', { day }));
    }
    const closuresIssue = validateClosures(closures);
    if (closuresIssue) {
      return setLocalIssue(t(closuresIssue.kind === 'order' ? 'bookingsSetup.closures.errOrder' : 'bookingsSetup.closures.errDates', { index: closuresIssue.index }));
    }
    setLocalIssue('');
    try {
      await save.mutateAsync({ ...values, version: settings.version, weeklyHours, closures });
      onSaved();
    } catch {
      // El error queda en save.error y se muestra arriba del botón.
    }
  });

  const numberField = (name: Exclude<keyof RulesValues, 'slotIntervalMinutes' | 'confirmationMode' | 'waitlistEnabled'>, label: string, hint?: string) => (
    <FormField label={label} hint={hint} error={errors[name]?.message}>
      <Input type="number" inputMode="numeric" disabled={!canEdit} {...form.register(name, { valueAsNumber: true })} />
    </FormField>
  );

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-6">
      <Card className="space-y-4 p-4">
        <h3 className="text-base font-semibold text-[var(--color-text)]">{t('bookingsSetup.settings.rulesSection')}</h3>
        <div className={RESPONSIVE_GRID.form}>
          <FormField label={t('bookingsSetup.settings.slotInterval')} error={errors.slotIntervalMinutes?.message}>
            <Select
              disabled={!canEdit}
              options={SLOT_INTERVALS.map((value) => ({ value: String(value), label: `${value} ${t('bookingsSetup.common.minutes')}` }))}
              {...form.register('slotIntervalMinutes', { valueAsNumber: true })}
            />
          </FormField>
          {numberField('leadTimeMinutes', t('bookingsSetup.settings.leadTime'), t('bookingsSetup.settings.leadTimeHint'))}
          {numberField('horizonDays', t('bookingsSetup.settings.horizon'))}
          <FormField label={t('bookingsSetup.settings.confirmationMode')} hint={t('bookingsSetup.settings.confirmationHint')}>
            <Select
              disabled={!canEdit}
              options={[
                { value: CONFIRMATION_MODES.automatic, label: t('bookingsSetup.settings.confirmAutomatic') },
                { value: CONFIRMATION_MODES.manual, label: t('bookingsSetup.settings.confirmManual') },
              ]}
              {...form.register('confirmationMode')}
            />
          </FormField>
          {numberField('cancellationWindowHours', t('bookingsSetup.settings.cancellationWindow'))}
          {numberField('rescheduleWindowHours', t('bookingsSetup.settings.rescheduleWindow'))}
          {numberField('maxReschedulesPerBooking', t('bookingsSetup.settings.maxReschedules'), t('bookingsSetup.settings.maxReschedulesHint'))}
          {numberField('paymentHoldMinutes', t('bookingsSetup.settings.paymentHold'), t('bookingsSetup.settings.paymentHoldHint'))}
        </div>
        <Switch label={t('bookingsSetup.settings.waitlistEnabled')} disabled={!canEdit} {...form.register('waitlistEnabled')} />
        <div className="max-w-xs">{numberField('waitlistOfferMinutes', t('bookingsSetup.settings.waitlistOffer'))}</div>
      </Card>

      <Card className="space-y-4 p-4">
        <h3 className="text-base font-semibold text-[var(--color-text)]">{t('bookingsSetup.settings.hoursSection')}</h3>
        <WeeklyHoursEditor value={weeklyHours} onChange={setWeeklyHours} disabled={!canEdit} />
      </Card>

      <Card className="space-y-4 p-4">
        <h3 className="text-base font-semibold text-[var(--color-text)]">{t('bookingsSetup.settings.closuresSection')}</h3>
        <ClosuresEditor value={closures} onChange={setClosures} disabled={!canEdit} />
      </Card>

      {localIssue && (
        <AlertBanner variant="warning" title={t('bookingsSetup.common.invalid')}>
          <p className="text-sm">{localIssue}</p>
        </AlertBanner>
      )}
      <SetupSaveError error={save.error} onReload={onReload} />

      {canEdit && (
        <Button type="submit" isLoading={save.isPending} className="w-full sm:w-auto">
          <Icon name="Save" size={16} />
          <span>{t('bookingsSetup.common.save')}</span>
        </Button>
      )}
    </form>
  );
};

interface SettingsPanelProps {
  canEdit: boolean;
}

/** Reglas, horario de atención y cierres de la agenda. El servidor aplica estas reglas a cada reserva. */
export const SettingsPanel: React.FC<SettingsPanelProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useBookingSettings();
  const [saved, setSaved] = useState(false);

  return (
    <section aria-labelledby="settings-title" className="space-y-4">
      <div>
        <h2 id="settings-title" className="text-lg font-bold text-[var(--color-text)]">
          {t('bookingsSetup.settings.title')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">{t('bookingsSetup.settings.subtitle')}</p>
        {data && <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('bookingsSetup.settings.timezone', { zone: data.timezone })}</p>}
      </div>
      {!canEdit && <AlertBanner variant="info" title={t('bookingsSetup.common.readOnly')} />}
      <p role="status" aria-live="polite" className="text-sm font-medium text-[var(--color-success-text)]">
        {saved ? t('bookingsSetup.common.saved') : ''}
      </p>
      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      ) : isError || !data ? (
        <ErrorState error={error} title={t('bookingsSetup.common.loadError')} message={t('bookingsSetup.common.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : (
        <SettingsForm key={data.version} settings={data} canEdit={canEdit} onReload={() => void refetch()} onSaved={() => setSaved(true)} onEdit={() => setSaved(false)} />
      )}
    </section>
  );
};
