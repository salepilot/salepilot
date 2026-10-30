import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Icon, Sheet } from '@/shared/ui';
import { SM_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { useMediaQuery } from '@/shared/hooks';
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

interface ActiveFilterChipProps {
  label: string;
  removeLabel: string;
  onRemove: () => void;
}

const ActiveFilterChip: React.FC<ActiveFilterChipProps> = ({ label, removeLabel, onRemove }) => (
  <button
    type="button"
    onClick={onRemove}
    aria-label={removeLabel}
    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--color-primary)] bg-[var(--color-primary-light)] px-2.5 text-[11px] font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
  >
    <span className="max-w-[12rem] truncate">{label}</span>
    <Icon name="X" size={12} className="shrink-0" />
  </button>
);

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
  const [localSearch, setLocalSearch] = useState(searchTerm);
  const [syncedTerm, setSyncedTerm] = useState(searchTerm);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isPopover = useMediaQuery(SM_MEDIA_QUERY);
  const filtersRef = useRef<HTMLDivElement>(null);
  const statusGroupName = useId();
  const filtersPanelId = FILTERS_PANEL_ID;

  // Si la URL cambia desde fuera (p. ej. tras registrar un contacto), el campo la refleja.
  if (syncedTerm !== searchTerm) {
    setSyncedTerm(searchTerm);
    setLocalSearch(searchTerm);
  }

  // La URL se actualiza tras una pausa al escribir, no en cada tecla.
  useEffect(() => {
    if (localSearch === searchTerm) return;
    const timer = setTimeout(() => onSearchChange(localSearch), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [localSearch, onSearchChange, searchTerm]);

  // En escritorio el panel es un popover: se cierra al pulsar fuera o con Escape.
  useEffect(() => {
    if (!isPopover || !filtersOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!filtersRef.current?.contains(event.target as Node)) setFiltersOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [filtersOpen, isPopover]);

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

  const activeFilterCount = Number(statusFilter !== 'all') + Number(unreplied);
  const activeStatusLabel = filters.find((filter) => filter.value === statusFilter)?.label;

  const filterContent = (
    <div className="space-y-4">
      {(isPopover || activeFilterCount > 0) && (
        <div className={`flex items-center gap-3 ${isPopover ? 'justify-between' : 'justify-end'}`}>
          {isPopover && <p className="text-sm font-bold text-[var(--color-text)]">{t('conversations.filters.title')}</p>}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--color-primary)] transition hover:bg-[var(--color-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              <Icon name="X" size={14} />
              {t('conversations.filters.clear')}
            </button>
          )}
        </div>
      )}

      <fieldset className="min-w-0 border-none p-0">
        <legend className="text-xs font-semibold text-[var(--color-text-muted)]">
          {t('conversations.filters.label')}
        </legend>
        <div className="mt-2 space-y-0.5">
          {filters.map((filter) => {
            const isSelected = statusFilter === filter.value;
            return (
              <label
                key={filter.value}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm transition ${
                  isSelected
                    ? 'bg-[var(--color-primary-light)] font-semibold text-[var(--color-primary)]'
                    : 'text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]'
                }`}
              >
                <input
                  type="radio"
                  name={statusGroupName}
                  value={filter.value}
                  checked={isSelected}
                  onChange={() => onStatusFilterChange(filter.value)}
                  className="h-4 w-4 accent-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                />
                <span className="flex-1">{filter.label}</span>
                {isSelected && <Icon name="Check" size={15} className="shrink-0 text-[var(--color-primary)]" />}
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-[var(--color-border)] pt-3 text-sm text-[var(--color-text)]">
        <input
          type="checkbox"
          checked={unreplied}
          onChange={(event) => onUnrepliedChange(event.target.checked)}
          className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        />
        <span className="flex-1">{t('conversations.filters.unreplied')}</span>
      </label>

      {!isPopover && (
        <Button fullWidth onClick={() => setFiltersOpen(false)}>
          {t('conversations.filters.done')}
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Icon name="Search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-subtle)]" size={17} />
          <input
            type="search"
            aria-label={t('conversations.search_label')}
            placeholder={t('conversations.search_placeholder')}
            value={localSearch}
            onChange={(event) => setLocalSearch(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] py-2 pl-10 pr-3 text-sm text-[var(--color-text)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          />
        </div>

        <div ref={filtersRef} className="relative shrink-0">
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls={filtersPanelId}
            aria-haspopup="dialog"
            onClick={() => setFiltersOpen((open) => !open)}
            className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
              filtersOpen || activeFilterCount > 0
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]'
            }`}
          >
            <Icon name="SlidersHorizontal" size={15} />
            <span>{t('conversations.filters.toggle')}</span>
            {activeFilterCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] text-[var(--color-primary-contrast)]">
                {activeFilterCount}
              </span>
            )}
          </button>

          {isPopover && filtersOpen && (
            <div
              id={filtersPanelId}
              role="dialog"
              aria-label={t('conversations.filters.title')}
              className="absolute right-0 top-full z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xl"
            >
              {filterContent}
            </div>
          )}
        </div>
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

      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {statusFilter !== 'all' && activeStatusLabel && (
            <ActiveFilterChip
              label={activeStatusLabel}
              removeLabel={t('conversations.filters.remove', { label: activeStatusLabel })}
              onRemove={() => onStatusFilterChange('all')}
            />
          )}
          {unreplied && (
            <ActiveFilterChip
              label={t('conversations.filters.unreplied')}
              removeLabel={t('conversations.filters.remove', { label: t('conversations.filters.unreplied') })}
              onRemove={() => onUnrepliedChange(false)}
            />
          )}
        </div>

        <label className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)]">
          <Icon name="ArrowDownUp" size={13} />
          <span className="sr-only">{t('conversations.sort.label')}</span>
          <span className="relative inline-flex items-center">
            <select
              aria-label={t('conversations.sort.label')}
              value={sort}
              onChange={(event) => onSortChange(parseConversationSort(event.target.value))}
              className="min-h-9 appearance-none rounded-lg border border-transparent bg-transparent py-1 pl-1 pr-6 text-xs font-semibold text-[var(--color-text)] transition hover:border-[var(--color-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              <option value={SORT_VALUES.newest}>{t('conversations.sort.newest')}</option>
              <option value={SORT_VALUES.oldest}>{t('conversations.sort.oldest')}</option>
            </select>
            <Icon name="ChevronDown" size={13} className="pointer-events-none absolute right-1 text-[var(--color-text-muted)]" />
          </span>
        </label>
      </div>

      {!isPopover && (
        <Sheet
          isOpen={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title={t('conversations.filters.title')}
          position="bottom"
        >
          <div id={filtersPanelId}>{filterContent}</div>
        </Sheet>
      )}
    </div>
  );
};
