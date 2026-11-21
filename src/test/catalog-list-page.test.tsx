import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { Catalog } from '@/features/orders';

const session = vi.hoisted(() => ({ role: 'owner' as 'owner' | 'viewer' }));

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: { id: 'usr_12345', role: session.role },
    role: session.role,
    isAuthenticated: true,
    checkPermission: () => ({ allowed: session.role !== 'viewer' }),
  }),
}));

const apiError = (status: number, code: string, requestId: string) =>
  HttpResponse.json({ code, message: 'x', requestId }, { status });

const renderCatalog = (path = '/catalog') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/catalog/new" element={<p>Pantalla de producto nuevo</p>} />
          <Route path="/catalog/:id/edit" element={<p>Pantalla de edición</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const tenantProducts = () => db.products.filter((product) => product.tenantId === 'tenant_1');
const firstProduct = () => tenantProducts()[0]!;
const checkboxOf = (name: string) => screen.findByRole('checkbox', { name: `Seleccionar ${name}` });

describe('Catálogo: listado (estados, selección y acciones)', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    session.role = 'owner';
  });

  describe('carga, error y contador', () => {
    it('shows one loading status with the final shape, then the honest counter', async () => {
      renderCatalog();
      expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/cargando/i);
      expect(await screen.findByText(/mostrando \d+ de \d+ productos/i)).toBeInTheDocument();
      expect(screen.queryByRole('status', { busy: true })).toBeNull();
    });

    it('shows the error with a retry and recovers when the server answers again', async () => {
      server.use(http.get('/api/v1/catalog/products', () => apiError(500, 'internal', 'req_catalogo_500'), { once: true }));
      renderCatalog();

      expect(await screen.findByText(/no se pudo cargar el catálogo/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

      expect(await screen.findByRole('link', { name: firstProduct().name })).toBeInTheDocument();
    });

    it('loads the next page when there are more products', async () => {
      const [first, second] = tenantProducts();
      server.use(
        http.get('/api/v1/catalog/products', ({ request }) => {
          const cursor = new URL(request.url).searchParams.get('cursor');
          const page = cursor ? [second!] : [first!];
          return HttpResponse.json({ items: page.map((product) => ({ ...product, title: product.name })), nextCursor: cursor ? null : '1', total: 2 });
        }),
      );
      renderCatalog();

      expect(await screen.findByText(/mostrando 1 de 2 productos/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /cargar más productos/i }));

      expect(await screen.findByText(/mostrando 2 de 2 productos/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /cargar más productos/i })).toBeNull();
    });
  });

  describe('vacíos y filtros', () => {
    it('invites the owner to create the first product when the catalog is empty', async () => {
      db.products = [];
      renderCatalog();

      expect(await screen.findByText(/no se encontraron productos en el catálogo/i)).toBeInTheDocument();
      fireEvent.click(screen.getAllByRole('button', { name: /nuevo producto/i }).at(-1)!);
      expect(await screen.findByText('Pantalla de producto nuevo')).toBeInTheDocument();
    });

    it('does not offer to create products to a read-only role, and says it is read-only', async () => {
      session.role = 'viewer';
      db.products = [];
      renderCatalog();

      expect(await screen.findByText(/no se encontraron productos en el catálogo/i)).toBeInTheDocument();
      expect(screen.getByText(/solo lectura/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /nuevo producto/i })).toBeNull();
      expect(screen.queryByRole('checkbox')).toBeNull();
    });

    it('offers to clear the filters when nothing matches the search', async () => {
      renderCatalog('/catalog?q=zzz-no-existe');

      expect(await screen.findByText(/ningún producto coincide con tu búsqueda/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /limpiar filtros/i }));

      expect(await screen.findByRole('link', { name: firstProduct().name })).toBeInTheDocument();
    });

    it('keeps the header and the search box mounted while a new search loads (R10-CO-01)', async () => {
      renderCatalog();
      const search = await screen.findByPlaceholderText(/buscar por nombre o sku/i);
      await screen.findByRole('link', { name: firstProduct().name });

      fireEvent.change(search, { target: { value: 'zzz-no-existe' } });

      // Recarga con datos visibles: el buscador y el título siguen siendo los mismos nodos, sin esqueleto de página.
      expect(screen.getByPlaceholderText(/buscar por nombre o sku/i)).toBe(search);
      expect(screen.getByRole('heading', { level: 1, name: /catálogo/i })).toBeInTheDocument();
      expect(await screen.findByText(/ningún producto coincide con tu búsqueda/i)).toBeInTheDocument();
    });

    it('warns when the URL carries filters that are not valid and ignores them', async () => {
      renderCatalog('/catalog?status=inventado');

      expect(await screen.findByText(/se descartaron filtros inválidos en la url/i)).toBeInTheDocument();
      expect(await screen.findByRole('link', { name: firstProduct().name })).toBeInTheDocument();
    });
  });

  describe('selección y acciones en lote', () => {
    it('shows the bulk actions only after selecting, and the visible-selection toggle', async () => {
      renderCatalog();
      await screen.findByRole('link', { name: firstProduct().name });
      expect(screen.queryByRole('group', { name: /acciones para seleccionados/i })).toBeNull();

      fireEvent.click(await checkboxOf(firstProduct().name));
      const group = screen.getByRole('group', { name: /acciones para seleccionados/i });
      expect(within(group).getByText(/1 productos seleccionados/i)).toBeInTheDocument();

      fireEvent.click(await checkboxOf(firstProduct().name));
      expect(screen.queryByRole('group', { name: /acciones para seleccionados/i })).toBeNull();
    });

    it('selects every visible product and then clears the selection', async () => {
      renderCatalog();
      await screen.findByRole('link', { name: firstProduct().name });

      fireEvent.click(screen.getByRole('button', { name: /seleccionar los \d+ productos visibles/i }));
      expect(screen.getByRole('group', { name: /acciones para seleccionados/i })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /quitar selección/i }));
      expect(screen.queryByRole('group', { name: /acciones para seleccionados/i })).toBeNull();
    });

    it('activates the selection, confirms with a notice that can be closed, and clears the selection', async () => {
      renderCatalog();
      fireEvent.click(await checkboxOf(firstProduct().name));

      fireEvent.click(screen.getByRole('button', { name: /^activar$/i }));

      expect(await screen.findByText(/se actualizaron 1 productos/i)).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: /acciones para seleccionados/i })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /cerrar/i }));
      expect(screen.queryByText(/se actualizaron 1 productos/i)).toBeNull();
    });

    it('moves the selection to draft', async () => {
      renderCatalog();
      fireEvent.click(await checkboxOf(firstProduct().name));

      fireEvent.click(screen.getByRole('button', { name: /pasar a borrador/i }));

      expect(await screen.findByText(/se actualizaron 1 productos/i)).toBeInTheDocument();
      expect(db.products.find((product) => product.id === firstProduct().id)?.status).toBe('draft');
    });

    it('asks for confirmation before archiving, and lets the person back out', async () => {
      renderCatalog();
      fireEvent.click(await checkboxOf(firstProduct().name));

      fireEvent.click(screen.getByRole('button', { name: /^archivar$/i }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByRole('heading', { name: /archivar/i })).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: /cancelar/i }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(db.products.find((product) => product.id === firstProduct().id)?.status).not.toBe('archived');

      fireEvent.click(screen.getByRole('button', { name: /^archivar$/i }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^archivar$/i }));
      expect(await screen.findByText(/se actualizaron 1 productos/i)).toBeInTheDocument();
      expect(db.products.find((product) => product.id === firstProduct().id)?.status).toBe('archived');
    });

    it('shows the failure with the request id when the bulk update fails', async () => {
      server.use(http.post('/api/v1/catalog/products/bulk', () => apiError(500, 'internal', 'req_bulk_500')));
      renderCatalog();
      fireEvent.click(await checkboxOf(firstProduct().name));

      fireEvent.click(screen.getByRole('button', { name: /^activar$/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(/no se pudieron actualizar los productos seleccionados/i);
      expect(alert).toHaveTextContent('req_bulk_500');
    });
  });

  describe('eliminar y editar', () => {
    it('opens the editor of the chosen product', async () => {
      renderCatalog();
      fireEvent.click(await screen.findByRole('button', { name: `Editar ${firstProduct().name}` }));
      expect(await screen.findByText('Pantalla de edición')).toBeInTheDocument();
    });

    it('asks before deleting, can be cancelled, and then deletes with a notice', async () => {
      renderCatalog();
      const total = tenantProducts().length;
      fireEvent.click(await screen.findByRole('button', { name: `Eliminar ${firstProduct().name}` }));

      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent(firstProduct().name);
      fireEvent.click(within(dialog).getByRole('button', { name: /cancelar/i }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(tenantProducts()).toHaveLength(total);

      fireEvent.click(screen.getByRole('button', { name: `Eliminar ${firstProduct().name}` }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /sí, eliminar/i }));

      expect(await screen.findByText(/se eliminó el producto/i)).toBeInTheDocument();
      expect(tenantProducts()).toHaveLength(total - 1);
    });

    it('shows the failure with the request id when the product cannot be deleted', async () => {
      server.use(http.delete('/api/v1/catalog/products/:id', () => apiError(409, 'conflict', 'req_del_409')));
      renderCatalog();
      fireEvent.click(await screen.findByRole('button', { name: `Eliminar ${firstProduct().name}` }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /sí, eliminar/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(/no se pudo eliminar el producto/i);
      expect(alert).toHaveTextContent('req_del_409');
    });
  });
});
