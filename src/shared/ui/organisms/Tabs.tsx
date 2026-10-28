import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';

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
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  defaultTabId,
  activeTabId,
  onChange,
  className = '',
}) => {
  const [selectedId, setSelectedId] = useState<string>(
    activeTabId || defaultTabId || items[0]?.id || ''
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
        className="flex items-center gap-1 border-b border-[var(--color-border)] overflow-x-auto no-scrollbar scroll-smooth"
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
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed ${
                isSelected
                  ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-border-strong)]'
              }`}
            >
              {tab.icon && <span className="w-4 h-4 shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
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
