import React from 'react';
import { Search, Filter } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { type ConversationStatusFilter } from '../api/queryKeys';

interface ConversationFiltersProps {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  statusFilter: ConversationStatusFilter | 'all';
  onStatusFilterChange: (val: ConversationStatusFilter | 'all') => void;
}

const SEARCH_DEBOUNCE_MS = 500;

export const ConversationFilters: React.FC<ConversationFiltersProps> = ({ searchTerm, onSearchChange, statusFilter, onStatusFilterChange }) => {
  const { t } = useTranslation();
  const [localSearch, setLocalSearch] = React.useState(searchTerm);
  const [syncedTerm, setSyncedTerm] = React.useState(searchTerm);

  // Si la URL cambia desde fuera (p. ej. tras registrar un contacto), el campo la refleja.
  if (syncedTerm !== searchTerm) {
    setSyncedTerm(searchTerm);
    setLocalSearch(searchTerm);
  }

  // La URL se actualiza tras una pausa al escribir, no en cada tecla.
  React.useEffect(() => {
    if (localSearch === searchTerm) return;
    const timer = setTimeout(() => onSearchChange(localSearch), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [localSearch, onSearchChange, searchTerm]);

  const filters: { label: string; value: ConversationStatusFilter | 'all' }[] = [
    { label: t('conversations.filters.all'), value: 'all' },
    { label: t('conversations.filters.bot_active'), value: 'bot_active' },
    { label: t('conversations.filters.waiting_agent'), value: 'waiting_agent' },
    { label: t('conversations.filters.agent_active'), value: 'agent_active' },
    { label: t('conversations.filters.closed'), value: 'closed' },
  ];

  return (
    <div className="p-4 border-b border-[var(--color-border)] space-y-3 bg-[var(--color-surface)]">
      <div className="relative">
        <Search className="absolute left-3 top-3.5 text-[var(--color-text-subtle)] pointer-events-none" size={18} aria-hidden="true" />
        <input
          type="search"
          aria-label={t('conversations.search_label')}
          placeholder={t('conversations.search_placeholder')}
          value={localSearch}
          onChange={(event) => setLocalSearch(event.target.value)}
          className="w-full pl-9 pr-4 py-2 min-h-11 text-sm rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] text-[var(--color-text)]"
        />
      </div>

      <div role="group" aria-label={t('conversations.filters.label')} className="flex items-center gap-1 overflow-x-auto pb-1">
        <Filter size={14} aria-hidden="true" className="text-[var(--color-text-subtle)] shrink-0 mr-1" />
        {filters.map((filter) => (
          <button
            type="button"
            key={filter.value}
            onClick={() => onStatusFilterChange(filter.value)}
            aria-pressed={statusFilter === filter.value}
            className={`px-3 min-h-11 rounded-lg text-xs font-medium whitespace-nowrap ${
              statusFilter === filter.value
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]'
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>
    </div>
  );
};
