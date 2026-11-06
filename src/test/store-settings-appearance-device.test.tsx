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
const rotateDevice = () => fireEvent.click(screen.getByRole('button', { name: /girar a (horizontal|vertical)/i }));

describe('Editor: selector de dispositivo de la vista previa', () => {
  beforeEach(() => {
    db.reset();
    db.appearanceTourCompleted = true;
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

  it('las flechas, Inicio y Fin cambian de opción y dan la vuelta', async () => {
    renderEditor();
    const radios = await group();
    const desktop = radios.getByRole('radio', { name: /^escritorio/i });

    fireEvent.keyDown(desktop, { key: 'ArrowRight' });
    const tablet = await radios.findByRole('radio', { name: /^tablet/i, checked: true });

    fireEvent.keyDown(tablet, { key: 'End' });
    const mobile = await radios.findByRole('radio', { name: /^móvil/i, checked: true });
    fireEvent.keyDown(mobile, { key: 'ArrowRight' });
    expect(await radios.findByRole('radio', { name: /^escritorio/i, checked: true })).toBeInTheDocument();

    fireEvent.keyDown(radios.getByRole('radio', { name: /^escritorio/i }), { key: 'ArrowLeft' });
    expect(await radios.findByRole('radio', { name: /^móvil/i, checked: true })).toBeInTheDocument();
    fireEvent.keyDown(radios.getByRole('radio', { name: /^móvil/i }), { key: 'Home' });
    expect(await radios.findByRole('radio', { name: /^escritorio/i, checked: true })).toBeInTheDocument();
  });

  it('el dispositivo y la orientación viajan en la URL y un valor inválido vuelve a escritorio/vertical', async () => {
    const first = renderEditor('?device=tablet');
    const radios = await group();
    expect(await radios.findByRole('radio', { name: /^tablet · 768 px/i, checked: true })).toBeInTheDocument();
    rotateDevice();
    expect(screen.getByTestId('search')).toHaveTextContent('tabletOrientation=landscape');
    expect(radios.getByRole('radio', { name: /^tablet · 1024 px/i })).toBeChecked();
    first.unmount();

    const landscape = renderEditor('?device=tablet&tabletOrientation=landscape');
    expect(await (await group()).findByRole('radio', { name: /^tablet · 1024 px/i, checked: true })).toBeInTheDocument();
    rotateDevice();
    expect(screen.getByTestId('search')).toHaveTextContent('device=tablet');
    expect(screen.getByTestId('search')).not.toHaveTextContent('tabletOrientation');
    landscape.unmount();

    renderEditor('?device=tablet&tabletOrientation=unknown');
    expect(await (await group()).findByRole('radio', { name: /^tablet · 768 px/i, checked: true })).toBeInTheDocument();
    cleanup();

    const firstDevice = renderEditor('?device=tablet');
    const firstDeviceRadios = await group();
    fireEvent.click(firstDeviceRadios.getByRole('radio', { name: /^móvil/i }));
    expect(screen.getByTestId('search')).toHaveTextContent('device=mobile');

    fireEvent.click(firstDeviceRadios.getByRole('radio', { name: /^escritorio/i }));
    expect(screen.getByTestId('search')).not.toHaveTextContent('device');
    firstDevice.unmount();

    renderEditor('?device=televisor');
    expect(await (await group()).findByRole('radio', { name: /^escritorio/i, checked: true })).toBeInTheDocument();
  });

  it('cada dispositivo guarda su propia orientación y girar uno no cambia al otro', async () => {
    renderEditor('?device=tablet');
    const radios = await group();
    rotateDevice();
    expect(screen.getByTestId('search')).toHaveTextContent('tabletOrientation=landscape');

    fireEvent.click(radios.getByRole('radio', { name: /^móvil/i }));
    expect(radios.getByRole('radio', { name: /^móvil · 375 px/i, checked: true })).toBeInTheDocument();
    expect(radios.getByRole('radio', { name: /^tablet · 1024 px/i })).toBeInTheDocument();
    expect(screen.getByTestId('search')).not.toHaveTextContent('mobileOrientation');

    // Pulsar de nuevo el icono elegido gira solo ese dispositivo.
    fireEvent.click(radios.getByRole('radio', { name: /^móvil · 375 px/i }));
    expect(screen.getByTestId('search')).toHaveTextContent('mobileOrientation=landscape');
    expect(radios.getByRole('radio', { name: /^móvil · 812 px/i, checked: true })).toBeInTheDocument();

    fireEvent.click(radios.getByRole('radio', { name: /^tablet/i }));
    expect(radios.getByRole('radio', { name: /^tablet · 1024 px/i, checked: true })).toBeInTheDocument();
    expect(radios.getByRole('radio', { name: /^móvil · 812 px/i })).toBeInTheDocument();
  });

  it('la tienda se pinta al ancho real del dispositivo y se reduce para caber en la columna', async () => {
    const { container } = renderEditor();
    const radios = await group();
    const frame = () => {
      const iframe = container.querySelector('iframe');
      if (!iframe) throw new Error('No hay vista previa');
      return iframe;
    };

    expect(frame().getAttribute('src')).toContain('la-jugueteria.localhost');
    expect(frame().getAttribute('src')).toContain('preview=appearance');

    setViewport(640, 600);
    expect(frame().style.width).toBe('1280px');
    expect(frame().style.transform).toBe('scale(0.5)');
    expect(frame().style.height).toBe('1200px');

    fireEvent.click(radios.getByRole('radio', { name: /^tablet/i }));
    expect(frame().style.width).toBe('768px');
    expect(container.querySelector('[data-preview-device-frame]')).toBeNull();
    expect(frame().style.transform).toBe(`scale(${600 / 1024})`);
    expect(frame().style.height).toBe('1024px');

    fireEvent.click(screen.getByRole('button', { name: /girar a horizontal/i }));
    expect(frame().style.width).toBe('1024px');
    expect(frame().style.height).toBe('768px');
    expect(frame().style.transform).toBe(`scale(${640 / 1024})`);

    fireEvent.click(screen.getByRole('button', { name: /girar a vertical/i }));
    fireEvent.click(radios.getByRole('radio', { name: /^móvil/i }));
    expect(frame().style.width).toBe('375px');
    expect(frame().style.transform).toBe(`scale(${600 / 812})`);
    fireEvent.click(screen.getByRole('button', { name: /girar a horizontal/i }));
    expect(frame().style.width).toBe('812px');
    expect(frame().style.height).toBe('375px');
    expect(frame().style.transform).toBe(`scale(${640 / 812})`);
  });

  it('muestra el tamaño sobre la vista previa sin carcasas o marcos físicos', async () => {
    const { container } = renderEditor();
    const radios = await group();
    const frame = container.querySelector('iframe');
    if (!frame) throw new Error('No hay vista previa');
    setViewport(640, 600);

    fireEvent.click(radios.getByRole('radio', { name: /^tablet/i }));
    expect(container.querySelector('[data-preview-device-frame]')).toBeNull();
    expect(container.querySelector('[data-preview-device-size]')).toHaveTextContent('768 × 1024 px');
    expect(screen.queryByText(/girar a (horizontal|vertical)/i)).not.toBeInTheDocument();

    fireEvent.click(radios.getByRole('radio', { name: /^móvil/i }));
    expect(container.querySelector('[data-preview-device-frame]')).toBeNull();
    expect(container.querySelector('[data-preview-device-size]')).toHaveTextContent('375 × 812 px');
    fireEvent.click(radios.getByRole('radio', { name: /^escritorio/i }));
    expect(container.querySelector('[data-preview-device-frame]')).toBeNull();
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
