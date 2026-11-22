import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { AppearanceEditorPage } from '@/features/store-settings';
import { CartPage } from '@/features/storefront/pages/CartPage';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';
import { CART_SUGGESTIONS_LIMIT } from '@/features/storefront/components/CartSuggestions';
import { DEFAULT_APPEARANCE, type StoreAppearance } from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 12000 };
const BAR = /comprar este producto/i;

const STORE_CONFIG = {
  businessName: 'Tienda Demo',
  currency: 'COP',
  taxIncluded: true,
  policies: { shipping: 'Envíos en 2 a 5 días.', returns: 'Devoluciones en 30 días.', warranty: 'Garantía de 90 días.', rightOfWithdrawal: 'Retracto según la ley.' },
  legalData: { companyName: 'Tienda Demo S.A.S.', nit: '900.123.456-7', address: 'Calle 100 # 15-20, Bogotá', phone: '+576013000000', supportEmail: 'soporte@tienda.co' },
  pqrChannelUrl: 'https://tienda.co/pqr',
  termsUrl: 'https://tienda.co/terminos',
  privacyUrl: 'https://tienda.co/privacidad',
  assistant: { enabled: false },
  appearance: DEFAULT_APPEARANCE,
};

const publish = (appearance: StoreAppearance) => {
  server.use(http.get('/api/v1/store/config', () => HttpResponse.json({ ...STORE_CONFIG, appearance })));
};

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });

/** jsdom no trae IntersectionObserver: este simula uno y deja decidir cuándo el elemento entra o sale de la vista. */
const EMPTY_RECT: DOMRectReadOnly = { x: 0, y: 0, width: 0, height: 0, top: 0, right: 0, bottom: 0, left: 0, toJSON: () => ({}) };
const observers: { observer: FakeIntersectionObserver; element: Element }[] = [];
class FakeIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds: readonly number[] = [];
  constructor(readonly callback: IntersectionObserverCallback) {}
  observe(element: Element) {
    observers.push({ observer: this, element });
  }
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}
const setInView = (isIntersecting: boolean) => {
  act(() => {
    observers.forEach(({ observer, element }) => {
      const entry: IntersectionObserverEntry = {
        boundingClientRect: EMPTY_RECT,
        intersectionRatio: isIntersecting ? 1 : 0,
        intersectionRect: EMPTY_RECT,
        isIntersecting,
        rootBounds: null,
        target: element,
        time: 0,
      };
      observer.callback([entry], observer);
    });
  });
};

describe('Ficha: barra de compra fija en móvil', () => {
  beforeEach(() => {
    db.reset();
    localStorage.clear();
    observers.length = 0;
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    publish(DEFAULT_APPEARANCE);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const renderProduct = (slug: string) =>
    render(
      <QueryClientProvider client={newClient()}>
        <MemoryRouter initialEntries={[`/p/${slug}`]}>
          <Routes>
            <Route path="/p/:slug" element={<ProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  const simpleProduct = () => {
    const product = db.products.find((candidate) => candidate.status === 'active' && candidate.inStock && candidate.variants.length <= 1 && !candidate.tags.includes('servicio'));
    if (!product) throw new Error('El mock no tiene un producto simple disponible');
    return product;
  };

  it('aparece cuando el botón de comprar sale de la vista y desaparece cuando vuelve', async () => {
    renderProduct(simpleProduct().slug);
    await screen.findByRole('heading', { level: 1 }, SLOW);
    expect(screen.queryByRole('region', { name: BAR })).not.toBeInTheDocument();

    setInView(false);
    const bar = await screen.findByRole('region', { name: BAR });
    expect(bar).toHaveClass('lg:hidden');

    setInView(true);
    await waitFor(() => expect(screen.queryByRole('region', { name: BAR })).not.toBeInTheDocument());
  });

  it('repite el precio con el aviso de impuestos y agrega el mismo producto al carrito', async () => {
    const product = simpleProduct();
    renderProduct(product.slug);
    await screen.findByRole('heading', { level: 1 }, SLOW);
    setInView(false);

    const bar = await screen.findByRole('region', { name: BAR });
    expect(await within(bar).findByText(/iva incluido/i)).toBeInTheDocument();
    expect(bar.textContent ?? '').toContain(String(product.priceCop).slice(0, 2));

    fireEvent.click(within(bar).getByRole('button', { name: /agregar al carrito/i }));
    await waitFor(() => expect(db.carts.size).toBeGreaterThan(0), SLOW);
  }, 30000);

  it('en un servicio con cita la acción lleva al panel de reserva', async () => {
    const service = { slug: 'club-juego-semanal' };
    const scroll = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scroll;
    renderProduct(service.slug);
    await screen.findByRole('heading', { level: 1 }, SLOW);
    setInView(false);

    const bar = await screen.findByRole('region', { name: BAR });
    fireEvent.click(within(bar).getByRole('button', { name: /elegir horario/i }));
    expect(scroll).toHaveBeenCalled();
  });

  it('un producto agotado no muestra la barra', async () => {
    const product = simpleProduct();
    // Se agota en la base simulada: el servidor es quien dice si hay inventario.
    const index = db.products.findIndex((candidate) => candidate.id === product.id);
    db.products[index] = { ...product, inStock: false, stock: 0, variants: product.variants.map((variant) => ({ ...variant, stock: 0 })) };

    renderProduct(product.slug);
    await screen.findByRole('heading', { level: 1 }, SLOW);
    setInView(false);
    expect(screen.queryByRole('region', { name: BAR })).not.toBeInTheDocument();
  });
});

describe('Carrito vacío: sugerencias del catálogo', () => {
  beforeEach(() => {
    db.reset();
    localStorage.clear();
  });
  afterEach(() => cleanup());

  const renderCart = () =>
    render(
      <QueryClientProvider client={newClient()}>
        <MemoryRouter initialEntries={['/cart']}>
          <Routes>
            <Route path="/cart" element={<CartPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('muestra productos reales del catálogo bajo el estado vacío', async () => {
    publish(DEFAULT_APPEARANCE);
    renderCart();
    expect(await screen.findByText(/tu carrito está vacío/i, undefined, SLOW)).toBeInTheDocument();
    const section = await screen.findByRole('region', { name: /te puede interesar/i }, SLOW);
    const cards = within(section).getAllByRole('link');
    expect(cards.length).toBeGreaterThan(0);
    expect(within(section).getAllByRole('heading', { level: 3 }).length).toBeLessThanOrEqual(CART_SUGGESTIONS_LIMIT);
  });

  it('con el ajuste apagado el carrito vacío queda como siempre', async () => {
    publish({ ...DEFAULT_APPEARANCE, cart: { showSuggestions: false } });
    renderCart();
    await screen.findByText(/tu carrito está vacío/i, undefined, SLOW);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.queryByRole('region', { name: /te puede interesar/i })).not.toBeInTheDocument();
  });

  it('si el catálogo falla, no se pinta nada y el estado vacío sigue', async () => {
    publish(DEFAULT_APPEARANCE);
    server.use(http.get('/api/v1/store/products', () => HttpResponse.json({ code: 'internal_error', message: 'x', requestId: 'r' }, { status: 500 })));
    renderCart();
    await screen.findByText(/tu carrito está vacío/i, undefined, SLOW);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.queryByRole('region', { name: /te puede interesar/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /explorar/i })).toBeInTheDocument();
  });

  it('si no hay productos disponibles, no se pinta nada', async () => {
    publish(DEFAULT_APPEARANCE);
    server.use(http.get('/api/v1/store/products', () => HttpResponse.json({ items: [], nextCursor: null, facets: [], priceRange: { minCop: 0, maxCop: 0 } })));
    renderCart();
    await screen.findByText(/tu carrito está vacío/i, undefined, SLOW);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.queryByRole('region', { name: /te puede interesar/i })).not.toBeInTheDocument();
  });
});

describe('Editor: ajuste «Sugerir productos con el carrito vacío»', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }));
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
    db.reset();
  });
  afterEach(() => cleanup());

  it('se guarda como borrador y la tienda pública no cambia hasta publicar', async () => {
    render(
      <QueryClientProvider client={newClient()}>
        <TestDataRouter initialEntries={['/store-settings/apariencia?task=purchase']}>
          <AppearanceEditorPage />
        </TestDataRouter>
      </QueryClientProvider>,
    );
    const toggle = await screen.findByRole('switch', { name: /sugerir productos con el carrito vacío/i }, SLOW);
    expect(toggle).toBeChecked();
    expect(screen.getByText(/las líneas, los totales y el botón de pago siempre se muestran/i)).toBeInTheDocument();

    fireEvent.click(toggle);
    fireEvent.click(await screen.findByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.cart.showSuggestions).toBe(false), SLOW);
    expect(db.storeSettings.publishedAppearance.cart?.showSuggestions ?? true).toBe(true);
  }, 30000);
});
