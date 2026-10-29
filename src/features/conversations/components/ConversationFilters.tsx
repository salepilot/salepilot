import React from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { Select } from '@/shared/ui';
import { parseConversationSort, type ConversationSort, type ConversationStatusFilter } from '../api/queryKeys';
import { FILTERS_PANEL_ID, SORT_VALUES, type ConversationView } from '../api/conversations.constants';

interface ConversationFiltersProps {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  view: ConversationView;
  onViewChange: (val: ConversationView) => void;
  statusFilter: ConversationStatusFilter | 'all';
  onStatusFilterChange: (val: ConversationStatusFilter | 'all') => void;
  sort: ConversationSort;
  onSortChange: (val: ConversationSort) => void;
  unreplied: boolean;
  onUnrepliedChange: (val: boolean) => void;
  onClearFilters: () => void;
}

const SEARCH_DEBOUNCE_MS = 500;

export const ConversationFilters: React.FC<ConversationFiltersProps> = ({
  searchTerm,
  onSearchChange,
  view,
  onViewChange,
  statusFilter,
  onStatusFilterChange,
  sort,
  onSortChange,
  unreplied,
  onUnrepliedChange,
  onClearFilters,
}) => {
  const { t } = useTranslation();
  const [localSearch, setLocalSearch] = React.useState(searchTerm);
  const [syncedTerm, setSyncedTerm] = React.useState(searchTerm);
  const [filtersExpanded, setFiltersExpanded] = React.useState(false);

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

  const views: { label: string; value: ConversationView }[] = [
    { label: t('conversations.views.all'), value: 'all' },
    { label: t('conversations.views.mine'), value: 'mine' },
    { label: t('conversations.views.unassigned'), value: 'unassigned' },
  ];
  const activeFilterCount = Number(statusFilter !== 'all') + Number(unreplied) + Number(sort !== 'newest');
  const filtersPanelId = FILTERS_PANEL_ID;

  return (
    <div className="space-y-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-subtle)]" size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label={t('conversations.search_label')}
            placeholder={t('conversations.search_placeholder')}
            value={localSearch}
            onChange={(event) => setLocalSearch(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] py-2 pl-10 pr-3 text-sm text-[var(--color-text)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          />
        </div>
        <button
          type="button"
          aria-expanded={filtersExpanded}
          aria-controls={filtersPanelId}
          onClick={() => setFiltersExpanded((expanded) => !expanded)}
          className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
            filtersExpanded || activeFilterCount > 0
              ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]'
          }`}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>{t('conversations.filters.toggle')}</span>
          {activeFilterCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] text-[var(--color-primary-contrast)]">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      <div role="group" aria-label={t('conversations.views.label')} className="flex w-full gap-1 overflow-x-auto snap-rail rounded-xl bg-[var(--color-surface-subtle)] p-1">
        {views.map((item) => (
          <button
            type="button"
            key={item.value}
            onClick={() => onViewChange(item.value)}
            aria-pressed={view === item.value}
            className={`min-h-9 flex-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
              view === item.value
                ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div id={filtersPanelId} hidden={!filtersExpanded} className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[var(--color-text)]">{t('conversations.filters.label')}</span>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              <X size={14} aria-hidden="true" />
              {t('conversations.filters.clear')}
            </button>
          )}
        </div>
        <div role="group" aria-label={t('conversations.filters.label')} className="flex items-center gap-2 overflow-x-auto snap-rail pb-1">
          {filters.map((filter) => (
            <button
              type="button"
              key={filter.value}
              onClick={() => onStatusFilterChange(filter.value)}
              aria-pressed={statusFilter === filter.value}
              className={`min-h-9 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                statusFilter === filter.value
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-2 text-xs font-medium text-[var(--color-text)] transition hover:bg-[var(--color-surface)]">
            <input
              type="checkbox"
              checked={unreplied}
              onChange={(event) => onUnrepliedChange(event.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            />
            {t('conversations.filters.unreplied')}
          </label>

          <label className="flex min-h-10 w-full flex-col items-stretch gap-1 rounded-xl px-2 text-xs font-medium text-[var(--color-text-muted)] sm:w-auto sm:flex-row sm:items-center">
            <span className="shrink-0">{t('conversations.sort.label')}</span>
            <Select
              aria-label={t('conversations.sort.label')}
              value={sort}
              onChange={(event) => onSortChange(parseConversationSort(event.target.value))}
              className="min-h-10 text-sm"
            >
              <option value={SORT_VALUES.newest}>{t('conversations.sort.newest')}</option>
              <option value={SORT_VALUES.oldest}>{t('conversations.sort.oldest')}</option>
            </Select>
          </label>
        </div>
      </div>
    </div>
  );
};
