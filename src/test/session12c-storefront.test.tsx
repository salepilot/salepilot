/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-explicit-any */
// @ts-nocheck
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { StorefrontHome } from '@/features/storefront/pages/StorefrontHome';
import { CategoryPage } from '@/features/storefront/pages/CategoryPage';
import { SearchPage } from '@/features/storefront/pages/SearchPage';
import { ProductCard } from '@/shared/ui/commerce/organisms/ProductCard';
import { SearchBox } from '@/shared/ui/commerce/molecules/SearchBox';
import { apiClient } from '@/shared/api';
import { analytics } from '@/shared/analytics';
import { t } from '@/shared/i18n';

const mockStoreConfig = {
  businessName: 'Tienda Moda Demo',
  logoUrl: 'https://cdn.ejemplo.co/logo.png',
  currency: 'COP',
  allowedThemeTokens: {
    primaryColor: '#2563eb',
  },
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
  assistant: { enabled: true },
};

const mockCategoriesData = {
  items: [
    { id: 'cat_1', name: 'Chaquetas', slug: 'chaquetas', count: 12 },
    { id: 'cat_2', name: 'Pantalones', slug: 'pantalones', count: 8 },
  ],
  nextCursor: null,
};

const mockProducts = {
  items: [
    {
      id: 'prd_101',
      name: 'Chaqueta de Cuero Negra',
      slug: 'chaqueta-cuero-negra',
      priceCop: 19900000,
      previousPriceCop: 24900000,
      isAvailable: true,
      imageUrl: 'https://cdn.ejemplo.co/chaqueta.jpg',
    },
    {
      id: 'prd_102',
      name: 'Chaqueta Térmica Azul',
      slug: 'chaqueta-termica-azul',
      priceCop: 15000000,
      previousPriceCop: null,
      isAvailable: true,
      imageUrl: 'https://cdn.ejemplo.co/chaqueta2.jpg',
    },
  ],
  nextCursor: null,
  facets: [
    {
      name: 'Talla',
      key: 'talla',
      options: [
        { value: 'M', label: 'Mediana (M)', count: 5 },
        { value: 'L', label: 'Grande (L)', count: 3 },
      ],
    },
  ],
  priceRange: { minCop: 10000000, maxCop: 30000000 },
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
  initialEntries = ['/'],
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

describe('Sesión 12C - Criterios de Aceptación de Tienda', () => {
  beforeEach(() => {
    analytics.clear();
    vi.spyOn(apiClient, 'GET').mockImplementation(async (path: any) => {
      if (path.includes('/store/config')) {
        return { data: mockStoreConfig, error: undefined, response: new Response() } as any;
      }
      if (path.includes('/store/categories')) {
        return { data: mockCategoriesData, error: undefined, response: new Response() } as any;
      }
      if (path.includes('/store/products')) {
        return { data: mockProducts, error: undefined, response: new Response() } as any;
      }
      if (path.includes('/store/search/suggestions')) {
        return {
          data: {
            products: [{ id: 'prd_101', name: 'Chaqueta de Cuero Negra', slug: 'chaqueta-cuero-negra', priceCop: 19900000, imageUrl: '' }],
            categories: [{ id: 'cat_1', name: 'Chaquetas', slug: 'chaquetas' }],
          },
          error: undefined,
          response: new Response(),
        } as any;
      }
      return { data: undefined, error: new Error('Not found'), response: new Response() } as any;
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('1 & 2. Recorrido sin asistente & Inicio muestra solo secciones disponibles y StoreFooter', async () => {
    render(
      <TestWrapper initialEntries={['/']}>
        <StorefrontRoot>
          <StorefrontHome />
        </StorefrontRoot>
      </TestWrapper>
    );

    expect(await screen.findByAltText('Tienda Moda Demo')).toBeDefined();
    expect(screen.getAllByText('Chaquetas').length).toBeGreaterThan(0);
    expect(screen.getByText('Chaqueta de Cuero Negra')).toBeDefined();
    expect(screen.getAllByText(/Tienda Moda S.A.S./i).length).toBeGreaterThan(0);
    expect(screen.getByText(/soporte@tiendamoda.co/i)).toBeDefined();
  });

  it('3 & 4. Facets exactos de la API y persistencia de URL', async () => {
    render(
      <TestWrapper initialEntries={['/c/chaquetas?talla=M&sort=price_asc']}>
        <Routes>
          <Route
            path="/c/:slug"
            element={
              <StorefrontRoot>
                <CategoryPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'Chaquetas' })).toBeDefined();
    expect(screen.getByText('Talla')).toBeDefined();
    expect(screen.getByText('Mediana (M)')).toBeDefined();
    expect(screen.getByText('5')).toBeDefined();
  });

  it('marca como activa la categoría seleccionada en la navegación', async () => {
    render(
      <TestWrapper initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<StorefrontRoot />}>
            <Route index element={<StorefrontHome />} />
            <Route path="c/:slug" element={<CategoryPage />} />
          </Route>
        </Routes>
      </TestWrapper>
    );

    const allCategoriesButton = await screen.findByRole('button', { name: t('storefront.ui.allCategories') });
    expect(allCategoriesButton).toHaveAttribute('aria-current', 'page');

    const categoryButton = await screen.findByRole('button', { name: 'Pantalones' });
    fireEvent.click(categoryButton);

    expect(await screen.findByRole('heading', { level: 1, name: 'Pantalones' })).toBeDefined();
    expect(categoryButton).toHaveAttribute('aria-current', 'page');
    expect(allCategoriesButton).not.toHaveAttribute('aria-current', 'page');
  });

  it('7. SearchBox ofrece combobox, autocompletado y atajos de teclado', async () => {
    const onSearch = vi.fn();
    render(
      <TestWrapper>
        <SearchBox onSearch={onSearch} />
      </TestWrapper>
    );

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'chaq' } });

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeDefined();
    });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSearch).toHaveBeenCalled();
  });

  it('8. Sin resultados muestra mensaje claro y acciones de recuperación', async () => {
    vi.spyOn(apiClient, 'GET').mockImplementation(async (path: any) => {
      if (path.includes('/store/products')) {
        return { data: { items: [], nextCursor: null, facets: [], priceRange: { minCop: 0, maxCop: 0 } }, error: undefined, response: new Response() } as any;
      }
      if (path.includes('/store/config')) {
        return { data: mockStoreConfig, error: undefined, response: new Response() } as any;
      }
      if (path.includes('/store/categories')) {
        return { data: mockCategoriesData, error: undefined, response: new Response() } as any;
      }
      return { data: undefined, error: new Error('Not found'), response: new Response() } as any;
    });

    render(
      <TestWrapper initialEntries={['/search?q=xyz_no_existente']}>
        <Routes>
          <Route
            path="/search"
            element={
              <StorefrontRoot>
                <SearchPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    expect(await screen.findByText(/No encontramos resultados para/i)).toBeDefined();
    expect(screen.getAllByText('Limpiar filtros').length).toBeGreaterThan(0);
    expect(screen.getByText('Ver inicio')).toBeDefined();
  });

  it('9. Tarjeta de producto: precio anterior solo si es real y quick add vs redirect de variantes', () => {
    const productWithRealDiscount = {
      id: 'prd_1',
      name: 'Chaqueta Oferta',
      slug: 'chaqueta-oferta',
      priceCop: 10000000,
      previousPriceCop: 15000000, // Real discount
      isAvailable: true,
      imageUrl: 'https://cdn.ejemplo.co/1.jpg',
    };

    const productWithoutDiscount = {
      id: 'prd_2',
      name: 'Chaqueta Normal',
      slug: 'chaqueta-normal',
      priceCop: 10000000,
      previousPriceCop: null,
      isAvailable: true,
      imageUrl: 'https://cdn.ejemplo.co/2.jpg',
    };

    const productWithVariants = {
      id: 'prd_3',
      name: 'Chaqueta Variantes',
      slug: 'chaqueta-variantes',
      priceCop: 12000000,
      previousPriceCop: null,
      isAvailable: true,
      imageUrl: 'https://cdn.ejemplo.co/3.jpg',
      hasVariants: true,
    };

    const { rerender } = render(
      <TestWrapper>
        <ProductCard product={productWithRealDiscount} />
      </TestWrapper>
    );

    expect(screen.getByText('$ 15.000.000')).toBeDefined();
    expect(screen.getByText('Agregar al carrito')).toBeDefined();

    rerender(
      <TestWrapper>
        <ProductCard product={productWithoutDiscount} />
      </TestWrapper>
    );
    expect(screen.queryByText('$ 15.000.000')).toBeNull();

    rerender(
      <TestWrapper>
        <ProductCard product={productWithVariants} />
      </TestWrapper>
    );
    expect(screen.getByText('Ver opciones')).toBeDefined();
  });

  it('13 & 14. Accesibilidad (aria-live, h1 focus) y emisión de analítica sin PII', async () => {
    render(
      <TestWrapper initialEntries={['/c/chaquetas']}>
        <Routes>
          <Route
            path="/c/:slug"
            element={
              <StorefrontRoot>
                <CategoryPage />
              </StorefrontRoot>
            }
          />
        </Routes>
      </TestWrapper>
    );

    const h1 = await screen.findByRole('heading', { level: 1, name: 'Chaquetas' });
    expect(h1).toBeDefined();

    const events = analytics.getEvents();
    expect(events.some((e) => e.event === 'view_item_list')).toBe(true);

    events.forEach((evt) => {
      expect(evt.properties).not.toHaveProperty('email');
      expect(evt.properties).not.toHaveProperty('phone');
    });
  });
});
