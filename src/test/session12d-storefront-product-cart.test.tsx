/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-explicit-any */
// @ts-nocheck
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';
import { CartPage } from '@/features/storefront/pages/CartPage';
import { apiClient } from '@/shared/api';
import { analytics } from '@/shared/analytics';

const mockStoreConfig = {
  businessName: 'Tienda Moda Demo',
  currency: 'COP',
  policies: {
    shipping: 'Envíos nacionales en 2 a 5 días hábiles.',
    returns: 'Devoluciones sin costo en los primeros 30 días.',
    warranty: 'Garantía de 90 días por defectos de fábrica.',
    rightOfWithdrawal: 'Derecho de retracto Ley 1480/2011.',
  },
  legalData: {
    companyName: 'Tienda Moda S.A.S.',
    nit: '900.123.456-7',
    address: 'Calle 100 # 15-20, Bogotá',
    phone: '+576013000000',
    supportEmail: 'soporte@tiendamoda.co',
  },
  pqrChannelUrl: 'https://tiendamoda.co/pqr',
  termsUrl: 'https://tiendamoda.co/terminos',
  privacyUrl: 'https://tiendamoda.co/privacidad',
  taxIncluded: true,
  assistant: { enabled: true },
};

const mockProductDetail = {
  id: 'prd_101',
  name: 'Chaqueta de Cuero Negra',
  slug: 'chaqueta-cuero-negra',
  priceCop: 19900000,
  previousPriceCop: 24900000,
  isAvailable: true,
  stock: 10,
  imageUrl: 'https://cdn.ejemplo.co/chaqueta.jpg',
  images: [
    { url: 'https://cdn.ejemplo.co/chaqueta1.jpg', alt: 'Chaqueta vista frontal' },
    { url: 'https://cdn.ejemplo.co/chaqueta2.jpg', alt: 'Chaqueta vista posterior' },
  ],
  category: { id: 'cat_1', name: 'Chaquetas', slug: 'chaquetas' },
  descriptionHtml: '<p>Chaqueta 100% cuero genuino con forro térmico interno.</p>',
  specifications: [{ name: 'Material', value: 'Cuero bovino 100%' }],
  variants: [
    { id: 'var_m', name: 'Talla M', stock: 5, price: { amount: 19900000, currency: 'COP', formatted: '$ 199.000' } },
    { id: 'var_l', name: 'Talla L', stock: 0, price: { amount: 19900000, currency: 'COP', formatted: '$ 199.000' } },
  ],
};

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });

const TestWrapper = ({
  children,
  initialEntries = ['/p/chaqueta-cuero-negra'],
}: {
  children?: React.ReactNode;
  initialEntries?: string[];
}) => {
  const [queryClient] = React.useState(() => createTestQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
};

describe('Sesión 12D - Ficha de Producto y Carrito', () => {
  let currentCartState: any;

  beforeEach(() => {
    localStorage.clear();
    analytics.clear();

    currentCartState = {
      id: 'cart_9911',
      lines: [
        {
          id: 'item_1',
          productId: 'prd_101',
          productName: 'Chaqueta de Cuero Negra',
          productSlug: 'chaqueta-cuero-negra',
          imageUrl: 'https://cdn.ejemplo.co/chaqueta.jpg',
          variantId: 'var_m',
          variantName: 'Talla M',
          quantity: 1,
          unitPriceCop: 19900000,
          totalPriceCop: 19900000,
          stock: 5,
        },
      ],
      subtotalCop: 19900000,
      totalCop: 19900000,
      updatedAt: '2026-10-26T10:00:00Z',
    };

    vi.spyOn(apiClient, 'GET').mockImplementation(async (path: any) => {
      if (path === '/store/config') {
        return { data: mockStoreConfig, error: undefined, response: new Response() } as any;
      }
      if (path === '/store/products/{slug}') {
        return { data: mockProductDetail, error: undefined, response: new Response() } as any;
      }
      if (path === '/store/products') {
        return { data: { items: [], nextCursor: null, facets: [], priceRange: { minCop: 0, maxCop: 0 } }, error: undefined, response: new Response() } as any;
      }
      if (path === '/store/categories') {
        return { data: { items: [] }, error: undefined, response: new Response() } as any;
      }
      if (path === '/store/carts/{id}') {
        return { data: currentCartState, error: undefined, response: new Response() } as any;
      }
      return { data: undefined, error: new Error('Not found'), response: new Response() } as any;
    });

    vi.spyOn(apiClient, 'POST').mockImplementation(async (path: any) => {
      if (path === '/store/carts') {
        return { data: { id: 'cart_9911', lines: [], subtotalCop: 0, totalCop: 0 }, error: undefined, response: new Response() } as any;
      }
      if (path === '/store/carts/{id}/items') {
        currentCartState = {
          ...currentCartState,
          lines: [
            ...currentCartState.lines,
            {
              id: 'item_2',
              productId: 'prd_101',
              productName: 'Chaqueta de Cuero Negra',
              variantId: 'var_m',
              variantName: 'Talla M',
              quantity: 1,
              unitPriceCop: 19900000,
              totalPriceCop: 19900000,
            },
          ],
        };
        return { data: currentCartState, error: undefined, response: new Response() } as any;
      }
      if (path === '/store/checkouts') {
        return { data: { id: 'chk_123', cartId: 'cart_9911' }, error: undefined, response: new Response() } as any;
      }
      return { data: undefined, error: new Error('Error'), response: new Response() } as any;
    });

    vi.spyOn(apiClient, 'PATCH').mockImplementation(async (path: any, options: any) => {
      const q = options?.body?.quantity || 1;
      currentCartState = {
        ...currentCartState,
        lines: currentCartState.lines.map((l: any) => ({
          ...l,
          quantity: q,
          totalPriceCop: l.unitPriceCop * q,
        })),
        totalCop: 19900000 * q,
        subtotalCop: 19900000 * q,
      };
      return { data: currentCartState, error: undefined, response: new Response() } as any;
    });

    vi.spyOn(apiClient, 'DELETE').mockImplementation(async () => {
      currentCartState = {
        ...currentCartState,
        lines: [],
        totalCop: 0,
        subtotalCop: 0,
      };
      return { data: currentCartState, error: undefined, response: new Response() } as any;
    });

    if ((apiClient.GET as any).mockClear) (apiClient.GET as any).mockClear();
    if ((apiClient.POST as any).mockClear) (apiClient.POST as any).mockClear();
    if ((apiClient.PATCH as any).mockClear) (apiClient.PATCH as any).mockClear();
    if ((apiClient.DELETE as any).mockClear) (apiClient.DELETE as any).mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('1. Ficha muestra detalles, galería con imágenes, SafeHtml y atajo de asistente', async () => {
    render(
      <TestWrapper initialEntries={['/p/chaqueta-cuero-negra']}>
        <Routes>
          <Route
            path="/p/:slug"
            element={
              <StorefrontRoot>
                <ProductDetailPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'Chaqueta de Cuero Negra' })).toBeDefined();
    expect(await screen.findByText('IVA Incluido')).toBeDefined();
    expect(screen.getByText('Talla M')).toBeDefined();
    expect(await screen.findByText('Agotado')).toBeDefined();
    expect(screen.getByText('Chaqueta 100% cuero genuino con forro térmico interno.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /preguntar sobre este producto/i }));

    const events = analytics.getEvents();
    expect(events.some((e) => e.event === 'view_item')).toBe(true);
    expect(
      events.some(
        (e) => e.event === 'assistant_open' && e.properties.source === 'product',
      ),
    ).toBe(true);
  });

  it('2. Error explícito al agregar sin elegir variante obligatoria', async () => {
    render(
      <TestWrapper initialEntries={['/p/chaqueta-cuero-negra']}>
        <Routes>
          <Route
            path="/p/:slug"
            element={
              <StorefrontRoot>
                <ProductDetailPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    await screen.findByRole('heading', { level: 1, name: 'Chaqueta de Cuero Negra' });

    const addButton = screen.getByRole('button', { name: /Agregar al carrito/i });
    fireEvent.click(addButton);

    expect(await screen.findByText(/Por favor selecciona una opción antes de agregar/i)).toBeDefined();
  });

  it('3. Selección de variante actualiza precio y permite agregar abriendo mini-carrito', async () => {
    render(
      <TestWrapper initialEntries={['/p/chaqueta-cuero-negra']}>
        <Routes>
          <Route
            path="/p/:slug"
            element={
              <StorefrontRoot>
                <ProductDetailPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    await screen.findByRole('heading', { level: 1, name: 'Chaqueta de Cuero Negra' });

    const variantOption = screen.getByText('Talla M');
    fireEvent.click(variantOption);

    const addButton = screen.getByRole('button', { name: /Agregar al carrito/i });
    fireEvent.click(addButton);

    expect(await screen.findByText('¡Agregado al carrito!')).toBeDefined();
    expect(screen.getByText('Ver carrito')).toBeDefined();
    expect(screen.getByText('Seguir comprando')).toBeDefined();
  });

  it('4. Bloqueo de doble clic durante mutación al agregar', async () => {
    localStorage.setItem('store_cart_id', JSON.stringify({ id: 'cart_9911', expiresAt: Date.now() + 100000 }));

    render(
      <TestWrapper initialEntries={['/p/chaqueta-cuero-negra']}>
        <Routes>
          <Route
            path="/p/:slug"
            element={
              <StorefrontRoot>
                <ProductDetailPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    await screen.findByRole('heading', { level: 1, name: 'Chaqueta de Cuero Negra' });
    fireEvent.click(screen.getByText('Talla M'));

    const addButton = screen.getByRole('button', { name: /Agregar al carrito/i });
    fireEvent.click(addButton);
    fireEvent.click(addButton);

    await waitFor(() => {
      const itemPostCalls = vi.mocked(apiClient.POST).mock.calls.filter(([path]) => path === '/store/carts/{id}/items');
      expect(itemPostCalls.length).toBe(1);
    });
  });

  it('5. Carrito muestra líneas, subtotal, impuestos, deshacer remoción e ir a pagar', async () => {
    localStorage.setItem('store_cart_id', JSON.stringify({ id: 'cart_9911', expiresAt: Date.now() + 100000 }));

    render(
      <TestWrapper initialEntries={['/cart']}>
        <Routes>
          <Route
            path="/cart"
            element={
              <StorefrontRoot>
                <CartPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'Carrito de compras' })).toBeDefined();
    expect(screen.getByText('Chaqueta de Cuero Negra')).toBeDefined();
    // El contrato no trae el nombre de la variante en la línea del carrito: no se inventa uno
    expect(screen.queryByText(/Opción:/)).toBeNull();
    expect(screen.getAllByText('Ir a pagar').length).toBeGreaterThan(0);

    const removeBtn = screen.getByRole('button', { name: /Eliminar Chaqueta de Cuero Negra/i });
    fireEvent.click(removeBtn);

    expect(await screen.findByText(/Se eliminó.*Chaqueta de Cuero Negra/i)).toBeDefined();
    expect(screen.getByText('Deshacer')).toBeDefined();
  });

  it('5b. Un error de servidor al cargar el carrito se muestra con reintento y no borra el carrito', async () => {
    localStorage.setItem('store_cart_id', JSON.stringify({ id: 'cart_9911', expiresAt: Date.now() + 100000 }));
    vi.spyOn(apiClient, 'GET').mockRejectedValue(new Error('boom'));

    render(
      <TestWrapper initialEntries={['/cart']}>
        <Routes>
          <Route path="/cart" element={<StorefrontRoot><CartPage /></StorefrontRoot>} />
        </Routes>
      </TestWrapper>
    );

    expect(await screen.findByText('No pudimos cargar tu carrito.')).toBeDefined();
    // Con todo fallando también hay aviso de configuración de la tienda (R10-TI-05): hay al menos un reintento.
    expect(screen.getAllByRole('button', { name: /reintentar|intentar de nuevo/i }).length).toBeGreaterThan(0);
    expect(localStorage.getItem('store_cart_id:localhost')).not.toBeNull();
  });

  it('6. Manejo de aviso 409 por falta de stock o cambio de precio', async () => {
    localStorage.setItem('store_cart_id', JSON.stringify({ id: 'cart_9911', expiresAt: Date.now() + 100000 }));

    vi.spyOn(apiClient, 'PATCH').mockImplementation(async () => {
      return {
        data: undefined,
        error: { status: 409, code: 'out_of_stock', message: 'Sin stock' },
        response: new Response('', { status: 409 }),
      } as any;
    });

    render(
      <TestWrapper initialEntries={['/cart']}>
        <Routes>
          <Route
            path="/cart"
            element={
              <StorefrontRoot>
                <CartPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'Carrito de compras' })).toBeDefined();

    const increaseBtn = screen.getByRole('button', { name: 'Aumentar cantidad' });
    fireEvent.click(increaseBtn);

    await waitFor(() => {
      expect(screen.getByText(/Uno o más productos del carrito superan el inventario disponible/i)).toBeDefined();
    });
  });

  it('7. Sincronización de carrito entre pestañas vía eventos storage', async () => {
    render(
      <TestWrapper initialEntries={['/cart']}>
        <Routes>
          <Route
            path="/cart"
            element={
              <StorefrontRoot>
                <CartPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    const storageEvent = new StorageEvent('storage', {
      key: 'store_cart_id:localhost',
      newValue: JSON.stringify({ id: 'cart_9911', expiresAt: Date.now() + 100000 }),
    });

    window.dispatchEvent(storageEvent);

    await waitFor(() => {
      expect(apiClient.GET).toHaveBeenCalled();
    });
  });
});
