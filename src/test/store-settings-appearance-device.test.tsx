import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { db } from '@/mocks/db';
import { AppearanceEditorPage } from '@/features/store-settings';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 12000 };
const GROUP = /ancho de la vista previa/i;

const stubMatchMedia = (matches: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
};

/** jsdom no mide el diseño: este observador entrega el tamaño de la columna de la vista previa. */
const resizeCallbacks: ResizeObserverCallback[] = [];
class FakeResizeObserver implements ResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe() {
    resizeCallbacks.push(this.callback);
  }
  unobserve() {}
  disconnect() {}
}
const setViewport = (width: number, height: number) => {
  act(() => {
    resizeCallbacks.forEach((callback) => {
      const rect: DOMRectReadOnly = { x: 0, y: 0, width, height, top: 0, right: width, bottom: height, left: 0, toJSON: () => ({}) };
      const entry: ResizeObserverEntry = {
        target: document.body,
        contentRect: rect,
        borderBoxSize: [],
        contentBoxSize: [],
        devicePixelContentBoxSize: [],
      };
      callback([entry], new FakeResizeObserver(callback));
    });
  });
};

const Search: React.FC = () => <output data-testid="search">{useLocation().search}</output>;

const renderEditor = (search = '') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TestDataRouter initialEntries={[`/store-settings/apariencia${search}`]}>
        <AppearanceEditorPage />
        <Search />
      </TestDataRouter>
    </QueryClientProvider>,
  );

const group = async () => within(await screen.findByRole('radiogroup', { name: GROUP }, SLOW));

describe('Editor: selector de dispositivo de la vista previa', () => {
  beforeEach(() => {
    db.reset();
    resizeCallbacks.length = 0;
    stubMatchMedia(true);
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('cada opción nombra el ancho que simula y solo la elegida entra en el orden de tabulación', async () => {
    renderEditor();
    const radios = await group();
    const desktop = radios.getByRole('radio', { name: /^escritorio · 1280 px$/i });
    const tablet = radios.getByRole('radio', { name: /^tablet · 768 px$/i });
    const mobile = radios.getByRole('radio', { name: /^móvil · 375 px$/i });
    expect(desktop).toBeChecked();
    expect(desktop).toHaveAttribute('tabindex', '0');
    expect(tablet).toHaveAttribute('tabindex', '-1');
    expect(mobile).toHaveAttribute('tabindex', '-1');
  });

  it('las flechas, Inicio y Fin cambian de opción, mueven el foco y dan la vuelta', async () => {
    renderEditor();
    const radios = await group();
    const desktop = radios.getByRole('radio', { name: /^escritorio/i });

    fireEvent.keyDown(desktop, { key: 'ArrowRight' });
    const tablet = await radios.findByRole('radio', { name: /^tablet/i, checked: true });
    expect(tablet).toHaveFocus();

    fireEvent.keyDown(tablet, { key: 'End' });
    const mobile = await radios.findByRole('radio', { name: /^móvil/i, checked: true });
    fireEvent.keyDown(mobile, { key: 'ArrowRight' });
    expect(await radios.findByRole('radio', { name: /^escritorio/i, checked: true })).toHaveFocus();

    fireEvent.keyDown(radios.getByRole('radio', { name: /^escritorio/i }), { key: 'ArrowLeft' });
    expect(await radios.findByRole('radio', { name: /^móvil/i, checked: true })).toBeInTheDocument();
    fireEvent.keyDown(radios.getByRole('radio', { name: /^móvil/i }), { key: 'Home' });
    expect(await radios.findByRole('radio', { name: /^escritorio/i, checked: true })).toBeInTheDocument();
  });

  it('el dispositivo viaja en la URL (?device=), sobrevive a la recarga y un valor inválido vuelve a escritorio', async () => {
    const first = renderEditor('?device=tablet');
    expect(await (await group()).findByRole('radio', { name: /^tablet/i, checked: true })).toBeInTheDocument();
    fireEvent.click((await group()).getByRole('radio', { name: /^móvil/i }));
    expect(screen.getByTestId('search')).toHaveTextContent('device=mobile');

    fireEvent.click((await group()).getByRole('radio', { name: /^escritorio/i }));
    expect(screen.getByTestId('search')).not.toHaveTextContent('device');
    first.unmount();

    renderEditor('?device=televisor');
    expect(await (await group()).findByRole('radio', { name: /^escritorio/i, checked: true })).toBeInTheDocument();
  });

  it('la tienda se pinta al ancho real del dispositivo y se reduce para caber en la columna', async () => {
    const { container } = renderEditor();
    const radios = await group();
    const frame = () => {
      const iframe = container.querySelector('iframe');
      if (!iframe) throw new Error('No hay vista previa');
      return iframe;
    };

    setViewport(640, 600);
    expect(frame().style.width).toBe('1280px');
    expect(frame().style.transform).toBe('scale(0.5)');
    expect(frame().style.height).toBe('1200px');

    fireEvent.click(radios.getByRole('radio', { name: /^tablet/i }));
    expect(frame().style.width).toBe('768px');
    expect(Number.parseFloat(frame().style.transform.replace('scale(', ''))).toBeCloseTo(640 / 768, 3);

    fireEvent.click(radios.getByRole('radio', { name: /^móvil/i }));
    expect(frame().style.width).toBe('375px');
    expect(frame().style.transform).toBe('scale(1)');
  });

  it('por debajo de lg el selector vive en la hoja de vista previa', async () => {
    stubMatchMedia(false);
    renderEditor();
    fireEvent.click(await screen.findByRole('button', { name: /^vista previa$/i }, SLOW));
    const sheet = await screen.findByRole('dialog', { name: /vista previa de tu tienda/i });
    const radios = within(sheet).getByRole('radiogroup', { name: GROUP });
    fireEvent.click(within(radios).getByRole('radio', { name: /^móvil/i }));
    expect(screen.getByTestId('search')).toHaveTextContent('device=mobile');
  });
});
