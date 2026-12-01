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
  /** Nombre accesible del tablist; si falta se usa el genérico del sistema de diseño. */
  ariaLabel?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  defaultTabId,
  activeTabId,
  onChange,
  storageKey,
  className = '',
  ariaLabel,
}) => {
  const [selectedId, setSelectedId] = usePersistentSelection(
    storageKey ?? null,
    items.map((item) => item.id),
    activeTabId || defaultTabId || items[0]?.id || '',
  );

  const currentId = activeTabId !== undefined ? activeTabId : selectedId;
  const dragRef = React.useRef<{ pointerId: number; startX: number; scrollLeft: number; moved: boolean } | null>(null);
  const suppressClickRef = React.useRef(false);

  const { t } = useTranslation();
  const handleSelect = (id: string) => {
    setSelectedId(id);
    onChange?.(id);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLButtonElement)) return;

    const focusedTabId = event.target.dataset.tabId;
    const enabledTabs = items.filter((item) => !item.disabled);
    const currentIndex = enabledTabs.findIndex((item) => item.id === focusedTabId);
    if (currentIndex < 0) return;

    let nextIndex: number;
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + enabledTabs.length) % enabledTabs.length;
        break;
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % enabledTabs.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = enabledTabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextTab = enabledTabs[nextIndex];
    handleSelect(nextTab.id);

    const nextButton = Array.from(event.currentTarget.children)
      .find((child): child is HTMLButtonElement =>
        child instanceof HTMLButtonElement && child.dataset.tabId === nextTab.id,
      );
    nextButton?.focus();
    if (nextButton && typeof nextButton.scrollIntoView === 'function') {
      nextButton.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    const maxScrollLeft = element.scrollWidth - element.clientWidth;
    if (maxScrollLeft <= 0) return;

    const delta = event.deltaX !== 0 ? event.deltaX : event.deltaY;
    if (delta === 0) return;

    const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, element.scrollLeft + delta));
    if (nextScrollLeft !== element.scrollLeft) {
      event.preventDefault();
      element.scrollLeft = nextScrollLeft;
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      scrollLeft: event.currentTarget.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const distance = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(distance) < 4) return;

    if (!drag.moved) {
      drag.moved = true;
      if (typeof event.currentTarget.setPointerCapture === 'function') {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    }

    event.preventDefault();
    event.currentTarget.scrollLeft = drag.scrollLeft - distance;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.moved) {
      suppressClickRef.current = true;
      if (
        typeof event.currentTarget.hasPointerCapture === 'function'
        && event.currentTarget.hasPointerCapture(event.pointerId)
      ) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }
    dragRef.current = null;
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className={`w-full ${className}`}>
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- el foco lo llevan las pestañas (tabindex móvil); la lista solo recibe las flechas que suben de ellas */}
      <div
        role="tablist"
        aria-label={ariaLabel ?? t('ui.tabs')}
        aria-orientation="horizontal"
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClickCapture={handleClickCapture}
        className="flex cursor-grab select-none gap-2 overflow-x-auto scrollbar-hide"
      >
        {items.map((tab) => {
          const isSelected = tab.id === currentId;
          return (
            <button
              type="button"
              key={tab.id}
              role="tab"
              id={`tab-${tab.id}`}
              data-tab-id={tab.id}
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => handleSelect(tab.id)}
              className={`flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border px-4 py-2 text-center text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                isSelected
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-sm'
                  : 'border-transparent bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] hover:border-[var(--color-border)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]'
              }`}
            >
              {tab.icon && <span className="h-4 w-4 shrink-0">{tab.icon}</span>}
              <span className="whitespace-nowrap leading-snug">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Cada pestaña tiene su panel para que `aria-controls` apunte a un nodo real; solo el activo monta contenido. */}
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`panel-${item.id}`}
          aria-labelledby={`tab-${item.id}`}
          hidden={item.id !== currentId}
          tabIndex={item.id === currentId ? 0 : -1}
          className="pt-4 focus-visible:outline-none"
        >
          {item.id === currentId ? item.content : null}
        </div>
      ))}
    </div>
  );
};
