import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';

const SLOW = { timeout: 12000 };
const PRODUCT_PATH = '/p/muneca-trapo-35-cm';
const PRODUCT_NAME = 'Muñeca de trapo 35 cm';

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/p/:slug" element={<ProductDetailPage />} />
          <Route path="/" element={<h1>Inicio de la tienda</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const failWith = (status: number, code: string) => HttpResponse.json({ code, message: 'forzado', requestId: `req_${status}` }, { status });

describe('Ficha de producto de la tienda: errores y avisos', { timeout: 60_000 }, () => {
  it('un producto que no existe dice «no encontrado» y ofrece volver al inicio', async () => {
    renderAt('/p/no-existe-este-producto');

    expect(await screen.findByRole('heading', { level: 1, name: 'Producto no encontrado' }, SLOW)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Volver al inicio' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio de la tienda' })).toBeInTheDocument();
  });

  it('un error del servidor no se confunde con «no encontrado»: ofrece reintentar y recupera la ficha', async () => {
    server.use(http.get('/api/v1/store/products/:slug', () => failWith(500, 'internal'), { once: true }));
    renderAt(PRODUCT_PATH);

    expect((await screen.findAllByText('No pudimos cargar el producto', undefined, SLOW)).length).toBeGreaterThan(0);
    expect(screen.queryByText('Producto no encontrado')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

    expect(await screen.findByRole('heading', { level: 1, name: PRODUCT_NAME }, SLOW)).toBeInTheDocument();
  });

  it('un fallo al agregar avisa y deja volver a intentar', async () => {
    server.use(http.post('/api/v1/store/carts/:id/items', () => failWith(500, 'internal')));
    renderAt(PRODUCT_PATH);
    await screen.findByRole('heading', { level: 1, name: PRODUCT_NAME }, SLOW);

    fireEvent.click(screen.getByText('Rojo'));
    fireEvent.click(screen.getByRole('button', { name: /agregar al carrito/i }));

    expect(await screen.findByText(/no pudimos agregar el producto al carrito/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /agregar al carrito/i })).toBeEnabled();
  });

  it('si el servidor dice que no hay inventario (409), explica qué hacer', async () => {
    server.use(http.post('/api/v1/store/carts/:id/items', () => failWith(409, 'out_of_stock')));
    renderAt(PRODUCT_PATH);
    await screen.findByRole('heading', { level: 1, name: PRODUCT_NAME }, SLOW);

    fireEvent.click(screen.getByText('Rojo'));
    fireEvent.click(screen.getByRole('button', { name: /agregar al carrito/i }));

    expect(await screen.findByText(/no hay suficiente inventario para esa cantidad/i, undefined, SLOW)).toBeInTheDocument();
  });

  it('cambiar de variante limpia el aviso de error anterior', async () => {
    server.use(http.post('/api/v1/store/carts/:id/items', () => failWith(409, 'out_of_stock')));
    renderAt(PRODUCT_PATH);
    await screen.findByRole('heading', { level: 1, name: PRODUCT_NAME }, SLOW);

    fireEvent.click(screen.getByText('Rojo'));
    fireEvent.click(screen.getByRole('button', { name: /agregar al carrito/i }));
    await screen.findByText(/no hay suficiente inventario/i, undefined, SLOW);

    fireEvent.click(screen.getByText('Azul'));

    expect(screen.queryByText(/no hay suficiente inventario/i)).not.toBeInTheDocument();
  });
});

describe('Ficha de producto de la tienda: variantes y existencias', { timeout: 60_000 }, () => {
  it('una variante agotada no se puede elegir y agregar sin elegir otra pide seleccionar una opción', async () => {
    renderAt(PRODUCT_PATH);
    await screen.findByRole('heading', { level: 1, name: PRODUCT_NAME }, SLOW);

    expect(screen.getByText('Verde').closest('button')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /agregar al carrito/i }));

    expect(await screen.findByText(/selecciona una opción antes de agregar al carrito/i)).toBeInTheDocument();
  });
});
