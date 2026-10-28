import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
});
