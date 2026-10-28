import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePersistentSelection } from '@/shared/hooks';
import { Tabs } from '@/shared/ui';

const VIEW_OPTIONS = ['cards', 'table'] as const;
const TAB_ITEMS = [
  { id: 'first', label: 'Primera', content: <p>Contenido inicial</p> },
  { id: 'second', label: 'Segunda', content: <p>Contenido seleccionado</p> },
];

describe('usePersistentSelection', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it('restores a saved selection and persists later changes', () => {
    localStorage.setItem('test.view', 'table');

    const { result, unmount } = renderHook(() =>
      usePersistentSelection('test.view', VIEW_OPTIONS, 'cards'),
    );
    expect(result.current[0]).toBe('table');

    act(() => result.current[1]('cards'));
    expect(localStorage.getItem('test.view')).toBe('cards');
    unmount();

    const restored = renderHook(() =>
      usePersistentSelection('test.view', VIEW_OPTIONS, 'table'),
    );
    expect(restored.result.current[0]).toBe('cards');
  });

  it('removes a saved value that is no longer an allowed option', () => {
    localStorage.setItem('test.view', 'list');

    const { result } = renderHook(() =>
      usePersistentSelection('test.view', VIEW_OPTIONS, 'cards'),
    );

    expect(result.current[0]).toBe('cards');
    expect(localStorage.getItem('test.view')).toBeNull();
  });

  it('restores the selected tab after remounting', () => {
    const renderTabs = () =>
      render(<Tabs items={TAB_ITEMS} defaultTabId="first" storageKey="test.tabs" />);

    const firstRender = renderTabs();
    fireEvent.click(screen.getByRole('tab', { name: 'Segunda' }));
    expect(screen.getByText('Contenido seleccionado')).toBeInTheDocument();
    firstRender.unmount();

    renderTabs();
    expect(screen.getByRole('tab', { name: 'Segunda' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Contenido seleccionado')).toBeInTheDocument();
  });

  it('does not submit a surrounding form when selecting a tab', () => {
    const onSubmit = vi.fn();

    render(
      <form onSubmit={onSubmit}>
        <Tabs items={TAB_ITEMS} defaultTabId="first" />
      </form>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Segunda' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('moves between tabs with the keyboard and keeps the selected tab in view', () => {
    render(<Tabs items={TAB_ITEMS} defaultTabId="first" />);

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Primera' }), { key: 'ArrowRight' });

    expect(screen.getByRole('tab', { name: 'Segunda' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Segunda' })).toHaveFocus();
    expect(screen.getByRole('tablist')).toHaveClass('overflow-x-auto', 'scrollbar-hide');
  });

  it('maps mouse wheel movement to horizontal scrolling when tabs overflow', () => {
    render(<Tabs items={TAB_ITEMS} defaultTabId="first" />);
    const tabList = screen.getByRole('tablist');
    Object.defineProperties(tabList, {
      scrollWidth: { configurable: true, value: 300 },
      clientWidth: { configurable: true, value: 100 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });

    fireEvent.wheel(tabList, { deltaY: 40 });

    expect(tabList.scrollLeft).toBe(40);
  });

  it('scrolls tabs when dragged with the mouse without selecting a tab', () => {
    render(<Tabs items={TAB_ITEMS} defaultTabId="first" />);
    const tabList = screen.getByRole('tablist');
    Object.defineProperties(tabList, {
      scrollWidth: { configurable: true, value: 300 },
      clientWidth: { configurable: true, value: 100 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });

    fireEvent.pointerDown(tabList, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 120 });
    fireEvent.pointerMove(tabList, { pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: 60 });
    fireEvent.pointerUp(tabList, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 60 });
    fireEvent.click(screen.getByRole('tab', { name: 'Segunda' }));

    expect(tabList.scrollLeft).toBe(60);
    expect(screen.getByRole('tab', { name: 'Primera' })).toHaveAttribute('aria-selected', 'true');
  });
});
