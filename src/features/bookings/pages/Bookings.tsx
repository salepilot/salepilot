import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon, LinkButton, Tabs, type TabItem, PageHeader } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { Gate, useSubscription } from '@/shared/entitlements';
import { addDaysToKey, isDateKey, startOfWeekKey, todayKey, weekKeys } from '@/shared/commerce/bookingTime';
import { panelPath } from '@/shared/navigation';
import { useSession } from '@/shared/session';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { BOOKING_FEATURE, BOOKING_PARAMS, BOOKING_STATUSES, BOOKING_WRITE_ROLES } from '../api/bookings.constants';
import { AgendaViewToggle, type AgendaView } from '../components/AgendaViewToggle';
import { BookingCalendar } from '../components/BookingCalendar';
import { BookingsList } from '../components/BookingsList';
import { WaitlistPanel } from '../components/WaitlistPanel';
import { ProfessionalsPanel } from '../components/setup/ProfessionalsPanel';
import { ServicesPanel } from '../components/setup/ServicesPanel';
import { SettingsPanel } from '../components/setup/SettingsPanel';
import { SETUP_WRITE_ROLES } from '../model/setup.constants';

/** Parámetros de la dirección del contenedor de la agenda (identificadores, no texto visible). */
const AGENDA_PARAMS = { tab: 'tab', view: 'view', week: 'week', day: 'day' } as const;
const TABS = { bookings: 'bookings', waitlist: 'waitlist', professionals: 'professionals', services: 'services', settings: 'settings' } as const;
type Tab = (typeof TABS)[keyof typeof TABS];
type View = AgendaView;
const CALENDAR_VIEW: View = 'calendar';

/**
 * Agenda: reservas (en lista o calendario semanal) y lista de espera. La pestaña, la vista, semana y día viven
 * en la dirección para que se puedan compartir y sobrevivan a la recarga.
 */
export const Bookings: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useSession();
  const { entitlements, hasFeature } = useSubscription();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get(AGENDA_PARAMS.tab);
  const activeTab: Tab = Object.values(TABS).find((candidate) => candidate === tabParam) ?? TABS.bookings;
  const canEditSetup = SETUP_WRITE_ROLES.includes(user?.role ?? '');
  const canEditBookings = BOOKING_WRITE_ROLES.includes(user?.role ?? '');
  const view: View = searchParams.get(AGENDA_PARAMS.view) === CALENDAR_VIEW ? CALENDAR_VIEW : 'list';
  const weekParam = searchParams.get(AGENDA_PARAMS.week);
  const weekStart = weekParam && isDateKey(weekParam) ? startOfWeekKey(weekParam) : startOfWeekKey(todayKey());
  const weekDays = weekKeys(weekStart);
  const dayParam = searchParams.get(AGENDA_PARAMS.day);
  const selectedDay = dayParam && weekDays.includes(dayParam) ? dayParam : weekDays.includes(todayKey()) ? todayKey() : weekStart;
  // Los filtros de estado y búsqueda viven en la dirección y valen para la lista y el calendario.
  const statusFilter = BOOKING_STATUSES.find((status) => status === searchParams.get(BOOKING_PARAMS.status));
  const queryFilter = searchParams.get(BOOKING_PARAMS.query) || undefined;

  const update = (mutate: (next: URLSearchParams) => void) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        mutate(next);
        return next;
      },
      { replace: true },
    );

  const changeWeek = (nextWeekStart: string) => {
    const weekdayOffset = Math.max(weekDays.indexOf(selectedDay), 0);
    update((params) => {
      params.set(AGENDA_PARAMS.week, nextWeekStart);
      params.set(AGENDA_PARAMS.day, addDaysToKey(nextWeekStart, weekdayOffset));
    });
  };

  const changeView = (next: View) =>
    update((params) => {
      if (next === CALENDAR_VIEW) params.set(AGENDA_PARAMS.view, CALENDAR_VIEW);
      else params.delete(AGENDA_PARAMS.view);
    });
  const viewToggle = <AgendaViewToggle view={view} onChange={changeView} />;

  const tabItems: TabItem[] = [
    {
      id: TABS.bookings,
      label: t('bookingsTabs.bookings'),
      icon: <Icon name="CalendarDays" size={16} />,
      content: (
        <div className="space-y-4">
          <h2 className="sr-only">{t('bookingsTabs.bookings')}</h2>
          {view === 'calendar' ? (
            <BookingCalendar
              viewToggle={viewToggle}
              weekStart={weekStart}
              selectedDay={selectedDay}
              professionalId={searchParams.get(BOOKING_PARAMS.professionalId)}
              status={statusFilter}
              query={queryFilter}
              canCreate={canEditBookings}
              onClearFilters={() =>
                update((params) => {
                  params.delete(BOOKING_PARAMS.status);
                  params.delete(BOOKING_PARAMS.query);
                })
              }
              onWeekChange={changeWeek}
              onDayChange={(day) => update((params) => params.set(AGENDA_PARAMS.day, day))}
              onToday={() =>
                update((params) => {
                  params.set(AGENDA_PARAMS.week, startOfWeekKey(todayKey()));
                  params.set(AGENDA_PARAMS.day, todayKey());
                })
              }
              onOpenList={(from, to) =>
                update((params) => {
                  params.delete(AGENDA_PARAMS.view);
                  params.delete(BOOKING_PARAMS.cursor);
                  params.set(BOOKING_PARAMS.from, from);
                  params.set(BOOKING_PARAMS.to, to);
                })
              }
            />
          ) : (
            <BookingsList viewToggle={viewToggle} />
          )}
        </div>
      ),
    },
    { id: TABS.waitlist, label: t('bookingsTabs.waitlist'), icon: <Icon name="Hourglass" size={16} />, content: <WaitlistPanel canEdit={canEditBookings} /> },
    { id: TABS.professionals, label: t('bookingsTabs.professionals'), icon: <Icon name="Users" size={16} />, content: <ProfessionalsPanel canEdit={canEditSetup} /> },
    { id: TABS.services, label: t('bookingsTabs.services'), icon: <Icon name="ConciergeBell" size={16} />, content: <ServicesPanel canEdit={canEditSetup} /> },
    { id: TABS.settings, label: t('bookingsTabs.settings'), icon: <Icon name="Settings" size={16} />, content: <SettingsPanel canEdit={canEditSetup} /> },
  ];

  // Si el plan no incluye reservas, el servidor también lo bloqueará; se evita ofrecer una agenda vacía.
  if (entitlements !== null && !hasFeature(BOOKING_FEATURE)) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-6 pb-20`}>
        <PageHeader title={t('bookings.title')} description={t('bookings.subtitle')} />
        <Gate feature={BOOKING_FEATURE}>{null}</Gate>
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-6 pb-20`}>
      <PageHeader
        title={t('bookings.title')}
        description={t('bookings.subtitle')}
        actions={
          canEditBookings && (
            <LinkButton to={panelPath.bookingNew()} variant="primary" className="w-full sm:w-auto">
              <Icon name="Plus" size={16} />
              <span>{t('bookingsNew.title')}</span>
            </LinkButton>
          )
        }
      />

      <Tabs
        items={tabItems}
        ariaLabel={t('bookingsTabs.label')}
        activeTabId={activeTab}
        onChange={(id) =>
          update((params) => {
            if (id === TABS.bookings) params.delete(AGENDA_PARAMS.tab);
            else params.set(AGENDA_PARAMS.tab, id);
          })
        }
      />
    </div>
  );
};
