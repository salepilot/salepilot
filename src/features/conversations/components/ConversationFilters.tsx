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

export const ConversationFilters: React.FC<ConversationFiltersProps> = ({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
}) => {
  const { t } = useTranslation();
  const [localSearch, setLocalSearch] = React.useState(searchTerm);

  // Sync local search with external searchTerm (if URL changes externally)
  React.useEffect(() => {
    if (searchTerm !== localSearch) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocalSearch(searchTerm);
    }
  }, [searchTerm, localSearch]);

  // Debounce logic
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== searchTerm) {
        onSearchChange(localSearch);
      }
    }, 500);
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
        <Search className="absolute left-3 top-2.5 text-[var(--color-text-subtle)]" size={18} />
        <input 
          type="text"
          aria-label={t('conversations.search_label')}
          placeholder={t('conversations.search_placeholder')}
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-[var(--color-border)] focus:outline-hidden focus:ring-2 focus:ring-primary/20 bg-[var(--color-surface-subtle)] transition-all"
        />
      </div>

      <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
        <Filter size={14} className="text-[var(--color-text-subtle)] shrink-0 mr-1" />
        {filters.map((f) => (
          <button
            key={f.value}
            onClick={() => onStatusFilterChange(f.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              statusFilter === f.value 
                ? 'bg-primary text-white shadow-xs' 
                : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] hover:bg-[var(--color-border)] active:scale-95'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
};
