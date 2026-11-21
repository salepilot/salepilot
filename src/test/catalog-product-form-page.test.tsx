import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { TestDataRouter } from './TestDataRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { CatalogProductFormPage } from '@/features/orders';

const session = vi.hoisted(() => ({ canEdit: true }));

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: { id: 'usr_12345', role: 'owner' },
    role: 'owner',
    isAuthenticated: true,
    checkPermission: () => ({ allowed: session.canEdit }),
  }),
}));

const Where = () => <output data-testid="where">{useLocation().pathname}</output>;

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <TestDataRouter initialEntries={[path]}>
        <Routes>
          <Route path="/catalog" element={<p>Listado</p>} />
          <Route path="/catalog/new" element={<CatalogProductFormPage />} />
          <Route path="/catalog/:id" element={<p>Ficha del producto</p>} />
          <Route path="/catalog/:id/edit" element={<CatalogProductFormPage />} />
        </Routes>
        <Where />
      </TestDataRouter>
    </QueryClientProvider>,
  );

const product = () => db.products.find((item) => item.tenantId === 'tenant_1')!;
const apiError = (status: number, requestId: string) => HttpResponse.json({ code: 'x', message: 'x', requestId }, { status });

describe('Catálogo: alta y edición como página propia', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    session.canEdit = true;
  });

  it('shows one loading status, then the new-product form with the focus on the title', async () => {
    renderAt('/catalog/new');
    expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/cargando/i);

    const heading = await screen.findByRole('heading', { level: 1, name: 'Nuevo Producto' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(document.title).toContain('Nuevo Producto');
  });

  it('loads the product into the edit form', async () => {
    renderAt(`/catalog/${product().id}/edit`);

    expect(await screen.findByRole('heading', { level: 1, name: 'Editar producto' })).toBeInTheDocument();
    expect((await screen.findAllByDisplayValue(product().name)).length).toBeGreaterThan(0);
    expect(document.title).toContain('Editar producto');
  });

  it('goes back to the product page when the person cancels an edit', async () => {
    renderAt(`/catalog/${product().id}/edit`);
    await screen.findAllByDisplayValue(product().name);

    fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));

    expect(await screen.findByText('Ficha del producto')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent(`/catalog/${product().id}`);
  });

  it('goes back to the list when the person cancels a new product', async () => {
    renderAt('/catalog/new');
    await screen.findByRole('heading', { level: 1, name: 'Nuevo Producto' });

    fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));

    expect(await screen.findByText('Listado')).toBeInTheDocument();
  });

  it('says the product was not found (404) with a way back and no retry', async () => {
    renderAt('/catalog/prd_que_no_existe/edit');

    expect(await screen.findByRole('heading', { level: 1, name: 'Producto no encontrado' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reintentar/i })).toBeNull();
    expect(screen.getByRole('button', { name: 'Volver al catálogo' }) ?? screen.getByRole('link', { name: 'Volver al catálogo' })).toBeInTheDocument();
  });

  it('shows the error with a retry when the product cannot be loaded, and recovers', async () => {
    server.use(http.get('/api/v1/catalog/products/:id', () => apiError(500, 'req_prod_500'), { once: true }));
    renderAt(`/catalog/${product().id}/edit`);

    expect(await screen.findByRole('heading', { level: 1, name: 'No pudimos cargar el producto' })).toBeInTheDocument();
    expect(screen.getByText(/req_prod_500/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

    expect((await screen.findAllByDisplayValue(product().name)).length).toBeGreaterThan(0);
  });

  it('shows the error with a retry when the categories cannot be loaded, even for a new product', async () => {
    server.use(http.get('/api/v1/catalog/products/taxonomy', () => apiError(500, 'req_tax_500'), { once: true }));
    renderAt('/catalog/new');

    expect(await screen.findByRole('heading', { level: 1, name: 'No pudimos cargar el producto' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Nuevo Producto' })).toBeInTheDocument();
  });

  it('shows the no-permission state, with a way back, to a role that cannot edit the catalog (R10-CO-02)', async () => {
    session.canEdit = false;
    renderAt('/catalog/new');

    const heading = await screen.findByRole('heading', { level: 1, name: /no puedes editar el catálogo/i });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.queryByRole('button', { name: /crear producto/i })).toBeNull();
    expect(screen.getByRole('button', { name: /volver al catálogo/i })).toBeInTheDocument();
  });

  it('asks before leaving a dirty form and lets the person keep editing (R10-CO-05)', async () => {
    renderAt('/catalog/new');
    await screen.findByRole('heading', { level: 1, name: 'Nuevo Producto' });
    fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: 'Borrador sin guardar' } });

    fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /seguir editando/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('where')).toHaveTextContent('/catalog/new');
  });
});
