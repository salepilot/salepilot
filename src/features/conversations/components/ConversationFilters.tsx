import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Checkbox, Icon, Input, SegmentedControl, Select } from '@/shared/ui';
import { useDebounce } from '@/shared/hooks';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import {
  parseConversationSort,
  parseStatusFilter,
  type ConversationSort,
  type ConversationStatusFilter,
} from '../api/queryKeys';
import { SORT_VALUES, type ConversationView } from '../api/conversations.constants';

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
  /** Incluye la vista y el texto: cualquier control fuera de «Todos» muestra el limpiado. */
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

/** Igual que en Pedidos y Catálogo: la URL se actualiza tras una pausa breve al escribir. */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Barra de búsqueda y filtros de la bandeja. Sigue el patrón de las otras listas del panel:
 * una tarjeta con los controles visibles, sin popovers ni hojas intermedias.
 */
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
  hasActiveFilters,
  onClearFilters,
}) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(searchTerm);
  const debouncedDraft = useDebounce(draft, SEARCH_DEBOUNCE_MS);
  /** Último valor que esta barra escribió en la URL: distingue «mis cambios» de «atrás/limpiar». */
  const pushedQuery = useRef(searchTerm);

  useEffect(() => {
    if (debouncedDraft === pushedQuery.current) return;
    pushedQuery.current = debouncedDraft;
    onSearchChange(debouncedDraft);
  }, [debouncedDraft, onSearchChange]);

  /** Si la URL cambia por otra vía (atrás, enlace externo, limpiar), el campo se sincroniza. */
  useEffect(() => {
    if (searchTerm === pushedQuery.current) return;
    pushedQuery.current = searchTerm;
    setDraft(searchTerm);
  }, [searchTerm]);

  const clearFilters = () => {
    setDraft('');
    pushedQuery.current = '';
    onClearFilters();
  };

  const statusOptions: { label: string; value: ConversationStatusFilter | 'all' }[] = [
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

  return (
    <section
      aria-label={t('conversations.filters.title')}
      className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
    >
      <div className={RESPONSIVE_GRID.filters}>
        <div className="sm:col-span-2">
          <Input
            type="search"
            aria-label={t('conversations.search_label')}
            placeholder={t('conversations.search_placeholder')}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            startIcon={<Icon name="Search" size={17} />}
          />
        </div>

        <Select
          aria-label={t('conversations.filters.label')}
          value={statusFilter}
          onChange={(event) => onStatusFilterChange(parseStatusFilter(event.target.value))}
          options={statusOptions}
          className="text-sm"
        />

        <Select
          aria-label={t('conversations.sort.label')}
          value={sort}
          onChange={(event) => onSortChange(parseConversationSort(event.target.value))}
          options={[
            { label: t('conversations.sort.newest'), value: SORT_VALUES.newest },
            { label: t('conversations.sort.oldest'), value: SORT_VALUES.oldest },
          ]}
          className="text-sm"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          options={views}
          value={view}
          onChange={onViewChange}
          label={t('conversations.views.label')}
          semantics="pressed"
          fill
          className="sm:w-auto"
        />
        <Checkbox
          label={t('conversations.filters.unreplied')}
          checked={unreplied}
          onChange={(event) => onUnrepliedChange(event.target.checked)}
        />
      </div>

      {hasActiveFilters && (
        <div className="flex justify-end border-t border-[var(--color-border)] pt-2">
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs">
            <Icon name="FunnelX" size={14} />
            <span>{t('conversations.filters.clear')}</span>
          </Button>
        </div>
      )}
    </section>
  );
};
