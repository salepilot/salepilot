import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { AlertBanner, Badge, Button, Card, Dialog, EmptyState, ErrorState, FormField, Icon, IconButton, Input, Skeleton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isoWeekdayName } from '@/shared/commerce/bookingTime';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useProfessionals, type BookingProfessional } from '../../api/useAgendaData';
import { useBookingSettings, useSaveProfessional } from '../../api/useAgendaSetup';
import { cloneClosures, cloneWeek, emptyWeek, validateClosures, validateWeeklyHours, type ClosureInput, type DayHours } from '../../model/agendaForms';
import { PROFESSIONAL_NAME_MAX, PROFESSIONAL_NAME_MIN } from '../../model/setup.constants';
import { ClosuresEditor } from './ClosuresEditor';
import { SetupSaveError } from './SetupSaveError';
import { WeeklyHoursEditor } from './WeeklyHoursEditor';

const createSchema = (t: ReturnType<typeof useTranslation>['t']) =>
  z.object({
    name: z.string().trim().min(PROFESSIONAL_NAME_MIN, t('bookingsSetup.pros.errName')).max(PROFESSIONAL_NAME_MAX, t('bookingsSetup.pros.errName')),
    isActive: z.boolean(),
  });

type FormValues = z.infer<ReturnType<typeof createSchema>>;

interface ProfessionalFormProps {
  professional: BookingProfessional | null;
  businessHours: DayHours[];
  onDone: (created: boolean) => void;
  onCancel: () => void;
}

/** Se monta al abrir el diálogo, así cada apertura empieza con los datos vigentes. */
const ProfessionalForm: React.FC<ProfessionalFormProps> = ({ professional, businessHours, onDone, onCancel }) => {
  const { t } = useTranslation();
  const save = useSaveProfessional();
  const schema = useMemo(() => createSchema(t), [t]);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: professional?.name ?? '', isActive: professional?.isActive ?? true },
  });
  const { errors } = form.formState;
  const [useOwnHours, setUseOwnHours] = useState(professional?.weeklyHours != null);
  const [weeklyHours, setWeeklyHours] = useState<DayHours[]>(() => cloneWeek(professional?.weeklyHours ?? businessHours));
  const [closures, setClosures] = useState<ClosureInput[]>(() => cloneClosures(professional?.closures ?? []));
  const [localIssue, setLocalIssue] = useState('');

  const submit = form.handleSubmit(async (values) => {
    if (useOwnHours) {
      const issue = validateWeeklyHours(weeklyHours);
      if (issue) {
        const day = isoWeekdayName(issue.weekday);
        return setLocalIssue(t(issue.kind === 'order' ? 'bookingsSetup.hours.errOrder' : 'bookingsSetup.hours.errOverlap', { day }));
      }
    }
    const closuresIssue = validateClosures(closures);
    if (closuresIssue) {
      return setLocalIssue(t(closuresIssue.kind === 'order' ? 'bookingsSetup.closures.errOrder' : 'bookingsSetup.closures.errDates', { index: closuresIssue.index }));
    }
    setLocalIssue('');
    try {
      await save.mutateAsync({
        id: professional?.id ?? null,
        body: { name: values.name, isActive: values.isActive, weeklyHours: useOwnHours ? weeklyHours : null, closures },
      });
      onDone(professional === null);
    } catch {
      // El error queda en save.error y se muestra en el diálogo.
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      <FormField label={t('bookingsSetup.pros.name')} required error={errors.name?.message}>
        <Input autoComplete="off" maxLength={PROFESSIONAL_NAME_MAX} {...form.register('name')} />
      </FormField>
      <Switch label={t('bookingsSetup.pros.isActive')} description={t('bookingsSetup.pros.isActiveHint')} {...form.register('isActive')} />

      <Switch
        label={t('bookingsSetup.pros.useOwnHours')}
        description={t('bookingsSetup.pros.useOwnHoursHint')}
        checked={useOwnHours}
        onChange={(event) => setUseOwnHours(event.target.checked)}
      />
      {useOwnHours && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">{t('bookingsSetup.pros.hoursSection')}</h3>
          <WeeklyHoursEditor value={weeklyHours} onChange={setWeeklyHours} />
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">{t('bookingsSetup.pros.absencesSection')}</h3>
        <p className="text-xs text-[var(--color-text-muted)]">{t('bookingsSetup.pros.absencesHint')}</p>
        <ClosuresEditor value={closures} onChange={setClosures} />
      </div>

      {localIssue && (
        <AlertBanner variant="warning" title={t('bookingsSetup.common.invalid')}>
          <p className="text-sm">{localIssue}</p>
        </AlertBanner>
      )}
      <SetupSaveError error={save.error} />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          <Icon name="X" size={16} />
          <span>{t('bookingsSetup.common.cancel')}</span>
        </Button>
        <Button type="submit" isLoading={save.isPending}>
          <Icon name="Save" size={16} />
          <span>{t('bookingsSetup.common.save')}</span>
        </Button>
      </div>
    </form>
  );
};

interface ProfessionalsPanelProps {
  canEdit: boolean;
}

/** Personas que atienden. Cada una puede tener horario propio (dentro del horario del negocio) y ausencias. */
export const ProfessionalsPanel: React.FC<ProfessionalsPanelProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useProfessionals();
  const settings = useBookingSettings();
  const [editing, setEditing] = useState<BookingProfessional | 'new' | null>(null);
  const [notice, setNotice] = useState('');
  const businessHours = settings.data?.weeklyHours ?? emptyWeek();

  return (
    <section aria-labelledby="pros-title" className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 id="pros-title" className="text-lg font-bold text-[var(--color-text)]">
            {t('bookingsSetup.pros.title')}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">{t('bookingsSetup.pros.subtitle')}</p>
        </div>
        {canEdit && (
          <Button
            className="w-full sm:w-auto"
            onClick={() => {
              setNotice('');
              setEditing('new');
            }}
          >
            <Icon name="UserPlus" size={16} />
            <span>{t('bookingsSetup.pros.new')}</span>
          </Button>
        )}
      </div>
      {!canEdit && <AlertBanner variant="info" title={t('bookingsSetup.common.readOnly')} />}

      <p role="status" aria-live="polite" className="text-sm font-medium text-[var(--color-success-text)]">
        {notice}
      </p>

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
        <EmptyState headingLevel="h3" title={t('bookingsSetup.pros.emptyTitle')} description={t('bookingsSetup.pros.emptyDesc')} />
      ) : (
        <ul className={RESPONSIVE_GRID.entity}>
          {(data ?? []).map((professional) => (
            <li key={professional.id}>
              <Card className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 truncate text-sm font-semibold text-[var(--color-text)]" title={professional.name}>
                      {professional.name}
                    </h3>
                    <Badge variant={professional.isActive ? 'success' : 'neutral'} className="shrink-0 font-medium">
                      {professional.isActive ? t('bookingsSetup.common.active') : t('bookingsSetup.common.inactive')}
                    </Badge>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                    <Icon name="Clock" size={14} className="shrink-0" />
                    <span>{professional.weeklyHours ? t('bookingsSetup.pros.ownHours') : t('bookingsSetup.pros.businessHours')}</span>
                  </p>
                  {professional.closures.length > 0 && (
                    <p className="text-xs text-[var(--color-text-muted)]">{t(professional.closures.length === 1 ? 'bookingsSetup.pros.absences_one' : 'bookingsSetup.pros.absences_other', { count: professional.closures.length })}</p>
                  )}
                </div>
                {canEdit && (
                  <div className="flex justify-end">
                    <IconButton
                      variant="outline"
                      data-write
                      aria-label={t('bookingsSetup.pros.editOf', { name: professional.name })}
                      title={t('bookingsSetup.pros.editOf', { name: professional.name })}
                      icon={<Icon name="Pencil" size={16} />}
                      onClick={() => {
                        setNotice('');
                        setEditing(professional);
                      }}
                    />
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {canEdit && editing !== null && (
        <Dialog
          isOpen
          onClose={() => setEditing(null)}
          title={editing === 'new' ? t('bookingsSetup.pros.dialogNew') : t('bookingsSetup.pros.dialogEdit')}
          maxWidth="lg"
          dismissible={false}
        >
          <ProfessionalForm
            professional={editing === 'new' ? null : editing}
            businessHours={businessHours}
            onCancel={() => setEditing(null)}
            onDone={(created) => {
              setEditing(null);
              setNotice(created ? t('bookingsSetup.pros.created') : t('bookingsSetup.common.saved'));
            }}
          />
        </Dialog>
      )}
    </section>
  );
};
