import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { usePersistentSelection } from '@/shared/hooks';

export interface TabItem {
  id: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  content: React.ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  defaultTabId?: string;
  activeTabId?: string;
  onChange?: (id: string) => void;
  storageKey?: string;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  defaultTabId,
  activeTabId,
  onChange,
  storageKey,
  className = '',
}) => {
  const [selectedId, setSelectedId] = usePersistentSelection(
    storageKey ?? null,
    items.map((item) => item.id),
    activeTabId || defaultTabId || items[0]?.id || '',
  );

  const currentId = activeTabId !== undefined ? activeTabId : selectedId;

  const { t } = useTranslation();
  const handleSelect = (id: string) => {
    setSelectedId(id);
    onChange?.(id);
  };

  const currentTab = items.find((item) => item.id === currentId);

  return (
    <div className={`w-full ${className}`}>
      <div
        role="tablist"
        aria-label={t('ui.tabs')}
        aria-orientation="horizontal"
        className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]"
      >
        {items.map((tab) => {
          const isSelected = tab.id === currentId;
          return (
            <button
              key={tab.id}
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => handleSelect(tab.id)}
              className={`flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-center text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${
                isSelected
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]'
              }`}
            >
              {tab.icon && <span className="h-4 w-4 shrink-0">{tab.icon}</span>}
              <span className="min-w-0 whitespace-normal break-words leading-snug">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {currentTab && (
        <div
          role="tabpanel"
          id={`panel-${currentTab.id}`}
          aria-labelledby={`tab-${currentTab.id}`}
          tabIndex={0}
          className="pt-4 focus-visible:outline-none"
        >
          {currentTab.content}
        </div>
      )}
    </div>
  );
};
