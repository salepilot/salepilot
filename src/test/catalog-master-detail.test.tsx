import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { TestDataRouter } from './TestDataRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { Catalog, CatalogProductDetail, CatalogProductFormPage } from '@/features/orders';

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: { id: 'usr_12345', role: 'owner' },
    role: 'owner',
    isAuthenticated: true,
    checkPermission: () => ({ allowed: true }),
  }),
}));

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={makeClient()}>
      <TestDataRouter initialEntries={[path]}>
        <Routes>
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/catalog/new" element={<CatalogProductFormPage />} />
          <Route path="/catalog/:id" element={<CatalogProductDetail />} />
          <Route path="/catalog/:id/edit" element={<CatalogProductFormPage />} />
        </Routes>
      </TestDataRouter>
    </QueryClientProvider>,
  );

const firstProduct = () => db.products.find((product) => product.tenantId === 'tenant_1') ?? db.products[0]!;

describe('Catálogo: Page-level Master-Detail', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
  });

  it('links the product name in the master list to its own detail page', async () => {
    const product = firstProduct();
    renderAt('/catalog');

    const link = await screen.findByRole('link', { name: product.name });
    expect(link).toHaveAttribute('href', `/catalog/${product.id}`);
  });

  it('el icono de tarjetas cambia las columnas (3 al máximo del ancho), avisa con un distintivo y lo recuerda', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: !query.includes('96rem'),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }));
    localStorage.removeItem('salepilot.ui.gridColumns.catalog');
    const product = firstProduct();
    const gridOf = async () => (await screen.findByRole('link', { name: product.name })).closest('.grid');
    const cardsButton = () => screen.getByRole('button', { name: /^Vista de tarjetas con/ });
    const view = renderAt('/catalog?view=cards');

    expect(await gridOf()).toHaveClass('lg:grid-cols-4');
    fireEvent.click(await screen.findByRole('button', { name: /^Vista de tarjetas con columnas automáticas/ }));
    expect(await gridOf()).not.toHaveClass('lg:grid-cols-4');
    expect(cardsButton()).toHaveAccessibleName(/3 columnas/);
    expect(within(cardsButton()).getByText('3')).toBeInTheDocument();
    await waitFor(() => expect(within(cardsButton()).queryByText('3')).not.toBeInTheDocument(), { timeout: 3000 });

    fireEvent.click(cardsButton());
    fireEvent.click(cardsButton());
    expect(await gridOf()).toHaveClass('xl:grid-cols-5');
    expect(cardsButton()).toHaveAccessibleName(/5 columnas/);
    expect(localStorage.getItem('salepilot.ui.gridColumns.catalog')).toBe('5');

    fireEvent.click(cardsButton());
    expect(within(screen.getByRole('button', { name: /^Vista de tarjetas con columnas automáticas/ })).getByText('Auto')).toBeInTheDocument();
    expect(localStorage.getItem('salepilot.ui.gridColumns.catalog')).toBe('auto');
    view.unmount();
    localStorage.removeItem('salepilot.ui.gridColumns.catalog');
    vi.unstubAllGlobals();
  }, 60000);

  it('recuerda la vista elegida (tabla o tarjetas) al volver al listado', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('80rem') || query.includes('64rem'),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }));
    localStorage.removeItem('salepilot.ui.listView.catalog');
    const first = renderAt('/catalog');
    fireEvent.click(await screen.findByRole('button', { name: 'Vista de tabla' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(localStorage.getItem('salepilot.ui.listView.catalog')).toBe('table');
    first.unmount();

    const second = renderAt('/catalog');
    expect(await screen.findByRole('table')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Vista de tarjetas/ }));
    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());
    expect(localStorage.getItem('salepilot.ui.listView.catalog')).toBe('cards');
    second.unmount();
    localStorage.removeItem('salepilot.ui.listView.catalog');
    vi.unstubAllGlobals();
  }, 60000);

  it('loads the detail from a direct URL with its own heading and edit action', async () => {
    const product = firstProduct();
    renderAt(`/catalog/${product.id}`);

    expect(await screen.findByRole('heading', { level: 1, name: product.name })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /editar producto/i })).toHaveAttribute('href', `/catalog/${product.id}/edit`);
    expect(screen.getByText(/variantes e inventario/i)).toBeInTheDocument();
    expect(document.title).toContain(product.name);
  });

  it('shows not found with a way back when the product does not exist', async () => {
    renderAt('/catalog/prod_inexistente');

    expect(await screen.findByRole('heading', { level: 1, name: /producto no encontrado/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /volver al catálogo/i })).toBeInTheDocument();
  });

  it('creates a product on its own page and navigates to the detail', async () => {
    renderAt('/catalog/new');

    expect(await screen.findByRole('heading', { level: 1, name: /nuevo producto/i })).toBeInTheDocument();
    const details = screen.getByRole('region', { name: /información del producto/i });
    fireEvent.change(within(details).getByLabelText(/^Nombre/), { target: { value: 'Producto de prueba' } });
    fireEvent.change(screen.getByLabelText(/SKU/), { target: { value: 'PRU-01' } });
    fireEvent.change(screen.getByLabelText(/^Precio\s*\*?$/), { target: { value: '35000' } });
    fireEvent.change(screen.getByLabelText(/Stock/), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /crear producto/i }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Producto de prueba' })).toBeInTheDocument();
    expect(db.products.some((product) => product.name === 'Producto de prueba')).toBe(true);
  });
});
