import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon, LinkButton, SegmentedControl, Tabs, type SegmentedOption, type TabItem, PageHeader } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { addDaysToKey, startOfWeekKey, todayKey, weekKeys } from '@/shared/commerce/bookingTime';
import { panelPath } from '@/shared/navigation';
import { useSession } from '@/shared/session';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { BOOKING_PARAMS } from '../api/bookings.constants';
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
type View = 'list' | 'calendar';
const CALENDAR_VIEW: View = 'calendar';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const CREATE_ROLES: readonly string[] = ['owner', 'admin', 'agent'];

/**
 * Agenda: reservas (en lista o calendario semanal) y lista de espera. La pestaña, la vista, semana y día viven
 * en la dirección para que se puedan compartir y sobrevivan a la recarga.
 */
export const Bookings: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get(AGENDA_PARAMS.tab);
  const activeTab: Tab = Object.values(TABS).find((candidate) => candidate === tabParam) ?? TABS.bookings;
  const canEditSetup = SETUP_WRITE_ROLES.includes(user?.role ?? '');
  const view: View = searchParams.get(AGENDA_PARAMS.view) === CALENDAR_VIEW ? CALENDAR_VIEW : 'list';
  const weekParam = searchParams.get(AGENDA_PARAMS.week);
  const weekStart = weekParam && DATE_KEY.test(weekParam) ? startOfWeekKey(weekParam) : startOfWeekKey(todayKey());
  const weekDays = weekKeys(weekStart);
  const dayParam = searchParams.get(AGENDA_PARAMS.day);
  const selectedDay = dayParam && weekDays.includes(dayParam) ? dayParam : weekDays.includes(todayKey()) ? todayKey() : weekStart;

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

  const viewOptions: SegmentedOption<View>[] = [
    { value: 'list', label: t('bookingsView.list') },
    { value: 'calendar', label: t('bookingsView.calendar') },
  ];

  const tabItems: TabItem[] = [
    {
      id: TABS.bookings,
      label: t('bookingsTabs.bookings'),
      icon: <Icon name="CalendarDays" size={16} />,
      content: (
        <div className="space-y-6">
          <SegmentedControl
            label={t('bookingsView.label')}
            semantics="pressed"
            options={viewOptions}
            value={view}
            onChange={(next) =>
              update((params) => {
                if (next === CALENDAR_VIEW) params.set(AGENDA_PARAMS.view, CALENDAR_VIEW);
                else params.delete(AGENDA_PARAMS.view);
              })
            }
          />
          {view === 'calendar' ? (
            <BookingCalendar
              weekStart={weekStart}
              selectedDay={selectedDay}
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
                  params.set(BOOKING_PARAMS.from, from);
                  params.set(BOOKING_PARAMS.to, to);
                })
              }
            />
          ) : (
            <BookingsList />
          )}
        </div>
      ),
    },
    { id: TABS.waitlist, label: t('bookingsTabs.waitlist'), icon: <Icon name="Hourglass" size={16} />, content: <WaitlistPanel /> },
    { id: TABS.professionals, label: t('bookingsTabs.professionals'), icon: <Icon name="Users" size={16} />, content: <ProfessionalsPanel canEdit={canEditSetup} /> },
    { id: TABS.services, label: t('bookingsTabs.services'), icon: <Icon name="ConciergeBell" size={16} />, content: <ServicesPanel canEdit={canEditSetup} /> },
    { id: TABS.settings, label: t('bookingsTabs.settings'), icon: <Icon name="Settings" size={16} />, content: <SettingsPanel canEdit={canEditSetup} /> },
  ];

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-6 pb-20`}>
      <PageHeader
        title={t('bookings.title')}
        description={t('bookings.subtitle')}
        actions={
          CREATE_ROLES.includes(user?.role ?? '') && (
            <LinkButton to={panelPath.bookingNew()} variant="primary" className="w-full sm:w-auto">
              <Icon name="Plus" size={16} />
              <span>{t('bookingsNew.title')}</span>
            </LinkButton>
          )
        }
      />

      <Tabs
        items={tabItems}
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
