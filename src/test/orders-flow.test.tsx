import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ToastProvider } from '@/shared/ui';
import { Orders } from '@/features/orders/pages/Orders';
import { OrderDetail } from '@/features/orders/pages/OrderDetail';

let currentRole: 'owner' | 'agent' = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
    can: () => true,
  }),
}));

const LocationProbe = () => {
  const location = useLocation();
  return <span data-testid="location-search">{location.search}</span>;
};

const renderAt = (path: string) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <LocationProbe />
          <Routes>
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/:id" element={<OrderDetail />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

// ord_2000: índice 0 → pending_confirmation
const PENDING_ORDER = 'ord_2000';

describe('Feature: Pedidos (lista, detalle y estado)', () => {
  beforeEach(() => {
    currentRole = 'owner';
    // La tabla solo se monta desde lg: en jsdom se simula un escritorio.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('64rem'),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists orders from the server and filters them by status through the URL', async () => {
    renderAt('/orders?status=shipped');

    expect(await screen.findByRole('heading', { level: 1, name: /gestión de pedidos/i })).toBeInTheDocument();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(within(row).getByText(/^enviado$/i)).toBeInTheDocument();
    }
    // La búsqueda por texto llega al servidor
    expect(screen.queryByText(/canal/i)).toBeNull();
  });

  it('shows an empty state with guidance when no order matches', async () => {
    renderAt('/orders?q=no-existe-este-pedido');
    expect(await screen.findByText(/no se encontraron pedidos/i)).toBeInTheDocument();
  });

  it('opens the detail of an order from the list', async () => {
    renderAt('/orders');
    const [firstButton] = await screen.findAllByRole('button', { name: /ver detalle del pedido ped-100000/i });
    fireEvent.click(firstButton as HTMLElement);
    expect(await screen.findByRole('heading', { level: 1, name: /pedido ped-100000/i })).toBeInTheDocument();
  });

  it('shows the order detail with real data only: no invented dates, SKUs or customer placeholders', async () => {
    renderAt(`/orders/${PENDING_ORDER}`);
    expect(await screen.findByRole('heading', { level: 1, name: /pedido ped-100000/i })).toBeInTheDocument();
    expect(screen.getByText('Laura Gómez')).toBeInTheDocument();
    expect(screen.getByText(/medellín, antioquia/i)).toBeInTheDocument();
    expect(screen.queryByText(/sku:/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /copiar enlace de pago/i })).toBeNull();
    // Una fecha solo aparece donde el servidor la informa (creación); envío y entrega no tienen fecha
    const timeline = screen.getByRole('heading', { name: /línea de tiempo del pedido/i }).parentElement as HTMLElement;
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(4);
  });

  it('changes the status for real: the server stores it and the screen reflects it', async () => {
    renderAt(`/orders/${PENDING_ORDER}`);
    await screen.findByRole('heading', { level: 1, name: /pedido ped-100000/i });

    fireEvent.click(await screen.findByRole('button', { name: /^confirmar pedido$/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/a "confirmado"/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /confirmar cambio/i }));

    expect(await screen.findByText(/estado actualizado correctamente/i)).toBeInTheDocument();
    expect(db.orders.find((order) => order.id === PENDING_ORDER)?.orderStatus).toBe('confirmed');
    // Ya confirmado, la siguiente acción posible es "en preparación"
    expect(await screen.findByRole('button', { name: /marcar en preparación/i })).toBeInTheDocument();
  });

  it('warns when someone else changed the order in the meantime', async () => {
    renderAt(`/orders/${PENDING_ORDER}`);
    await screen.findByRole('heading', { level: 1, name: /pedido ped-100000/i });

    fireEvent.click(await screen.findByRole('button', { name: /^confirmar pedido$/i }));
    // Otra persona lo canceló antes de que se confirme el cambio
    db.orders = db.orders.map((order) => (order.id === PENDING_ORDER ? { ...order, orderStatus: 'cancelled' } : order));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirmar cambio/i }));

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(/otra persona cambió este pedido/i)).toBeInTheDocument();
    fireEvent.click(within(alert).getByRole('button', { name: /recargar pedido/i }));
    await waitFor(() => expect(screen.getByText(/^cancelado$/i, { selector: 'span' })).toBeInTheDocument());
  });

  it('only owners and admins can cancel; agents see the other actions', async () => {
    currentRole = 'agent';
    renderAt(`/orders/${PENDING_ORDER}`);
    await screen.findByRole('heading', { level: 1, name: /pedido ped-100000/i });
    expect(await screen.findByRole('button', { name: /^confirmar pedido$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^cancelar pedido$/i })).toBeNull();
  });

  it('offers the server-side CSV export to the owner', async () => {
    renderAt('/orders');
    const exportButton = await screen.findByRole('button', { name: /exportar csv/i });
    await waitFor(() => expect(exportButton).toBeEnabled());
  });

  it('shows how many orders are loaded and links the number to the detail', async () => {
    renderAt('/orders');
    await screen.findByRole('table');

    expect(screen.getByText(/mostrando \d+ pedidos?/i)).toBeInTheDocument();
    const numberLink = screen.getAllByRole('link', { name: 'PED-100000' })[0];
    expect(numberLink).toHaveAttribute('href', `/orders/${PENDING_ORDER}`);
  });

  it('does not claim the order is missing when the server fails', async () => {
    server.use(
      http.get('/api/v1/orders/:id', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_ord_1' }, { status: 500 }),
      ),
    );
    renderAt(`/orders/${PENDING_ORDER}`);

    expect(await screen.findByRole('heading', { level: 1, name: /no pudimos cargar el pedido/i })).toBeInTheDocument();
    expect(screen.getByText(/req_ord_1/)).toBeInTheDocument();
    expect(screen.queryByText(/el pedido no existe/i)).toBeNull();
  });

  it('shows a real not-found message when the order does not exist', async () => {
    renderAt('/orders/ord_inexistente');

    expect(await screen.findByRole('heading', { level: 1, name: /pedido no encontrado/i })).toBeInTheDocument();
  });

  it('has no detectable accessibility violations in the list and the detail', async () => {
    const list = renderAt('/orders');
    await screen.findByRole('table');
    expect((await axe(list.container)).violations).toEqual([]);
    list.unmount();

    const detail = renderAt(`/orders/${PENDING_ORDER}`);
    await screen.findByRole('heading', { level: 1, name: /pedido ped-100000/i }, { timeout: 30_000 });
    expect((await axe(detail.container)).violations).toEqual([]);
  }, 45_000);

  it('sorts the table by column and exposes aria-sort', async () => {
    renderAt('/orders');
    const table = await screen.findByRole('table');
    const customerHeader = within(table).getByRole('columnheader', { name: /cliente/i });
    expect(customerHeader).toHaveAttribute('aria-sort', 'none');

    fireEvent.click(within(customerHeader).getByRole('button'));
    expect(customerHeader).toHaveAttribute('aria-sort', 'ascending');
    const firstRow = within(table).getAllByRole('row')[1] as HTMLElement;
    expect(within(firstRow).getByText('Andrés Restrepo')).toBeInTheDocument();

    fireEvent.click(within(customerHeader).getByRole('button'));
    expect(customerHeader).toHaveAttribute('aria-sort', 'descending');
  });

  it('keeps the table or cards view in the address instead of browser storage', async () => {
    renderAt('/orders');
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: /vista de tarjetas/i }));

    expect(screen.getByTestId('location-search')).toHaveTextContent('view=cards');
    expect(Object.keys(localStorage).some((key) => key.includes('orders.view'))).toBe(false);
  });
});
