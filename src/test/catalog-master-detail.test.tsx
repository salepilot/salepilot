import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/catalog/new" element={<CatalogProductFormPage />} />
          <Route path="/catalog/:id" element={<CatalogProductDetail />} />
          <Route path="/catalog/:id/edit" element={<CatalogProductFormPage />} />
        </Routes>
      </MemoryRouter>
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
