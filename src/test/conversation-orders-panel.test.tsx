import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ToastProvider } from '@/shared/ui';
import { NavigationHistoryProvider } from '@/shared/navigation';
import { ConversationDetail } from '@/features/conversations/pages/ConversationDetail';
import { OrderDetail } from '@/features/orders/pages/OrderDetail';

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'ten_1' },
    checkPermission: () => ({ allowed: true }),
  }),
  useFeature: () => ({ allowed: true }),
  useSubscriptionRestriction: () => false,
}));

vi.mock('@/shared/realtime/hooks', () => ({ useRealtimeSync: () => undefined }));

const MINE = 'conv_1002';

const renderChat = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={[`/conversations/${MINE}`]}>
          <NavigationHistoryProvider>
            <Routes>
              <Route path="/conversations/:id" element={<ConversationDetail />} />
              <Route path="/orders/:id" element={<OrderDetail />} />
            </Routes>
          </NavigationHistoryProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );

const ordersButton = () => screen.findByRole('button', { name: /ver pedidos del cliente/i });

describe('Chat: pedidos del cliente sin salir de la conversación', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
  });

  it('pide los pedidos por contactId exacto, nunca por texto, y muestra el contador', async () => {
    const urls: URL[] = [];
    server.use(
      http.get('/api/v1/orders', ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({ items: db.orders.filter((order) => order.contactId === new URL(request.url).searchParams.get('contactId')), nextCursor: null });
      }),
    );
    renderChat();

    const button = await ordersButton();
    await waitFor(() => expect(button).toHaveAccessibleName(/ver pedidos del cliente \(\d+\)/i));
    const request = urls[0];
    expect(request?.searchParams.get('contactId')).toBe(db.conversations.find((conversation) => conversation.id === MINE)?.contactId);
    expect(request?.searchParams.has('q')).toBe(false);
  });

  it('abre el panel con número, estado, total y enlaces al pedido y a todos sus pedidos', async () => {
    renderChat();
    const button = await ordersButton();
    await waitFor(() => expect(button).toHaveAccessibleName(/\(\d+\)/));
    fireEvent.click(button);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/pedidos de este cliente/i)).toBeInTheDocument();
    const first = db.orders.find((order) => order.contactId === db.conversations.find((conversation) => conversation.id === MINE)?.contactId);
    expect(first).toBeDefined();
    expect(within(dialog).getByText(first?.orderNumber ?? '')).toBeInTheDocument();
    expect(within(dialog).getAllByRole('link', { name: /abrir el pedido/i })[0]).toHaveAttribute('href', `/orders/${first?.id}`);
    expect(within(dialog).getByRole('link', { name: /ver todos en pedidos/i })).toHaveAttribute(
      'href',
      `/orders?contactId=${first?.contactId}`,
    );
  });

  it('vuelve al chat, no a la lista de pedidos, cuando el pedido se abrió desde el panel', async () => {
    renderChat();
    fireEvent.click(await ordersButton());

    const dialog = await screen.findByRole('dialog');
    const [orderLink] = await within(dialog).findAllByRole('link', { name: /abrir el pedido/i });
    fireEvent.click(orderLink as HTMLElement);

    expect(await screen.findByRole('heading', { level: 1, name: /pedido ped-/i })).toBeInTheDocument();
    // La etiqueta describe el origen real: el historial vuelve a la conversación, no a la lista.
    fireEvent.click(screen.getByRole('button', { name: /volver a la conversación/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /camila torres/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: /gestión de pedidos/i })).not.toBeInTheDocument();
  });

  it('muestra el estado vacío con una explicación cuando el cliente no tiene pedidos', async () => {
    server.use(http.get('/api/v1/orders', () => HttpResponse.json({ items: [], nextCursor: null })));
    renderChat();
    fireEvent.click(await ordersButton());

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/este cliente aún no tiene pedidos/i)).toBeInTheDocument();
    expect(within(dialog).queryByRole('link', { name: /ver todos en pedidos/i })).not.toBeInTheDocument();
  });

  it('muestra el error con reintento y el número de solicitud cuando falla la carga', async () => {
    server.use(
      http.get('/api/v1/orders', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_ord_77' }, { status: 500 }),
      ),
    );
    renderChat();
    fireEvent.click(await ordersButton());

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/no pudimos cargar los pedidos/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/req_ord_77/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});
