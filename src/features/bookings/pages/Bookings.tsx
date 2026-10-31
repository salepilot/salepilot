import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon, LinkButton, SegmentedControl, Tabs, type SegmentedOption, type TabItem } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { startOfWeekKey, todayKey } from '@/shared/commerce/bookingTime';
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
const AGENDA_PARAMS = { tab: 'tab', view: 'view', week: 'week' } as const;
const TABS = { bookings: 'bookings', waitlist: 'waitlist', professionals: 'professionals', services: 'services', settings: 'settings' } as const;
type Tab = (typeof TABS)[keyof typeof TABS];
type View = 'list' | 'calendar';
const CALENDAR_VIEW: View = 'calendar';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const CREATE_ROLES: readonly string[] = ['owner', 'admin', 'agent'];

/**
 * Agenda: reservas (en lista o en calendario por semana) y lista de espera. La pestaña, la vista y la semana viven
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

  const update = (mutate: (next: URLSearchParams) => void) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        mutate(next);
        return next;
      },
      { replace: true },
    );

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
              onWeekChange={(next) => update((params) => params.set(AGENDA_PARAMS.week, next))}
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
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[var(--color-text)] outline-none">
            <Icon name="CalendarDays" className="text-[var(--color-primary)]" size={24} />
            <span>{t('bookings.title')}</span>
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('bookings.subtitle')}</p>
        </div>
        {CREATE_ROLES.includes(user?.role ?? '') && (
          <LinkButton to={panelPath.bookingNew()} variant="primary" className="w-full sm:w-auto">
            <Icon name="Plus" size={16} />
            <span>{t('bookingsNew.title')}</span>
          </LinkButton>
        )}
      </div>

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
