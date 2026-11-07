import React from 'react';
import { Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

export type AgendaView = 'list' | 'calendar';

interface AgendaViewToggleProps {
  view: AgendaView;
  onChange: (view: AgendaView) => void;
}

/** Lista o calendario de la agenda: dos botones de solo icono (44 px) que viven en la barra de cada vista. */
export const AgendaViewToggle: React.FC<AgendaViewToggleProps> = ({ view, onChange }) => {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={t('bookingsView.label')} className="flex items-center gap-1">
      <IconButton
        variant={view === 'list' ? 'secondary' : 'ghost'}
        aria-pressed={view === 'list'}
        aria-label={t('bookingsView.list')}
        onClick={() => onChange('list')}
      >
        <Icon name="List" size={16} />
      </IconButton>
      <IconButton
        variant={view === 'calendar' ? 'secondary' : 'ghost'}
        aria-pressed={view === 'calendar'}
        aria-label={t('bookingsView.calendar')}
        onClick={() => onChange('calendar')}
      >
        <Icon name="CalendarDays" size={16} />
      </IconButton>
    </div>
  );
};
