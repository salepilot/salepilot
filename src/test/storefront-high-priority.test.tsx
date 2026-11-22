// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { useCart } from '@/shared/commerce/hooks';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';
import { ErrorState } from '@/shared/ui/molecules/ErrorState';
import { ApiError } from '@/shared/api';
import { AssistantLauncher } from '@/shared/ui/commerce/organisms/AssistantLauncher';
import { expectDefined } from './expectDefined';

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });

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

describe('Tienda: prioridad alta del recorrido', () => {
  beforeEach(() => {
    db.reset();
    localStorage.clear();
  });
  afterEach(() => cleanup());

  it('1. el contador del carrito se actualiza aunque otra instancia cree el carrito', async () => {
    const Badge = () => {
      const { cart } = useCart();
      return <span data-testid="count">{cart?.lines.reduce((total, line) => total + line.quantity, 0) ?? 0}</span>;
    };
    const Adder = () => {
      const { addToCart } = useCart();
      return (
        <button type="button" onClick={() => void addToCart({ productId: 'prod_1000', variantId: 'prod_1000_v1', quantity: 1 })}>
          agregar
        </button>
      );
    };
    render(
      <QueryClientProvider client={newClient()}>
        <Badge />
        <Adder />
      </QueryClientProvider>,
    );
    expect(screen.getByTestId('count')).toHaveTextContent('0');
    fireEvent.click(screen.getByRole('button', { name: 'agregar' }));
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'));
  });

  it('2. un producto simple (una sola variante) se agrega sin pedir una opción', async () => {
    renderProduct('torre-aros-arcoiris');
    fireEvent.click(expectDefined((await screen.findAllByRole('button', { name: /agregar al carrito/i }))[0]));
    await waitFor(() => expect([...db.carts.values()][0]?.lines).toHaveLength(1));
    expect(screen.queryByText(/selecciona una opción antes/i)).toBeNull();
    expect([...db.carts.values()][0]?.lines[0]?.variantId).toBe('prod_1001_v1');
  });

  it('3. un producto con varias variantes sigue exigiendo elegir una', async () => {
    renderProduct('oso-peluche-lazo-rojo');
    fireEvent.click(expectDefined((await screen.findAllByRole('button', { name: /agregar al carrito/i }))[0]));
    expect(await screen.findAllByText(/selecciona una opción antes/i)).not.toHaveLength(0);
    expect(db.carts.size).toBe(0);
  });

  it('4. un error 500 en la ficha no se muestra como «no encontrado»: trae causa, requestId y reintento', async () => {
    server.use(
      http.get('/api/v1/store/products/:slug', () =>
        HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'req_abc123' }, { status: 500 }),
      ),
    );
    renderProduct('torre-aros-arcoiris');
    expect(await screen.findByText(/estamos teniendo un problema de nuestro lado/i)).toBeInTheDocument();
    expect(screen.getByText(/req_abc123/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    expect(screen.queryByText(/producto no encontrado/i)).toBeNull();
  });

  it('4b. un 404 sí es «producto no encontrado»', async () => {
    renderProduct('no-existe-este-producto');
    expect(await screen.findByRole('heading', { level: 1, name: /producto no encontrado/i })).toBeInTheDocument();
  });

  it('4c. ErrorState distingue servidor, permiso, límite y red', () => {
    const cases: [ApiError | Error, RegExp][] = [
      [new ApiError(503, 'x', 'x', 'req_1'), /problema de nuestro lado/i],
      [new ApiError(403, 'forbidden', 'x', 'req_2'), /no tienes permiso/i],
      [new ApiError(429, 'rate_limited', 'x', 'req_3'), /muchas solicitudes/i],
      [new TypeError('Failed to fetch'), /no fue posible conectar/i],
    ];
    for (const [error, text] of cases) {
      const { unmount } = render(<ErrorState error={error} />);
      expect(screen.getByText(text)).toBeInTheDocument();
      unmount();
    }
  });

  it('5. el botón del asistente queda por debajo de los diálogos', () => {
    render(<AssistantLauncher onClick={() => undefined} isOpen={false} />);
    const wrapper = screen.getByRole('button').closest('div');
    expect(wrapper?.className).toContain('z-[var(--z-sheet)]');
    expect(wrapper?.className).not.toContain('z-50');
  });
});
