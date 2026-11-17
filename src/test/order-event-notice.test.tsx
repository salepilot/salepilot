import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { db } from '@/mocks/db';
import { MessageBubble } from '@/features/conversations/components/MessageBubble';
import { mapMessageDtoToViewModel, type MessageViewModel } from '@/features/conversations/api/mappers';

const eventMessage = (overrides: Partial<MessageViewModel> = {}): MessageViewModel => ({
  id: 'msg_ev_1',
  conversationId: 'conv_1001',
  author: 'system',
  type: 'order_event',
  text: 'respaldo para exportaciones',
  mediaUrl: null,
  sources: [],
  confidence: null,
  status: null,
  createdAt: new Date('2026-10-30T15:00:00Z'),
  orderEvent: {
    orderId: 'ord_2001',
    orderNumber: 'PED-100001',
    kind: 'status_changed',
    orderStatus: 'preparing',
    previousOrderStatus: 'confirmed',
    paymentStatus: 'paid',
    previousPaymentStatus: 'paid',
  },
  ...overrides,
});

const renderBubble = (message: MessageViewModel) =>
  render(
    <MemoryRouter>
      <MessageBubble message={message} />
    </MemoryRouter>,
  );

describe('Chat: aviso de sistema de un pedido', () => {
  it('se dibuja con los datos estructurados y enlaza al pedido, no con el texto de respaldo', () => {
    renderBubble(eventMessage());
    expect(screen.getByText(/el pedido ped-100001 pasó de confirmado a en preparación/i)).toBeInTheDocument();
    expect(screen.queryByText(/respaldo para exportaciones/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver pedido/i })).toHaveAttribute('href', '/orders/ord_2001');
  });

  it('cubre la creación y el cambio de pago', () => {
    const base = eventMessage().orderEvent;
    const { unmount } = renderBubble(
      eventMessage({ orderEvent: base ? { ...base, kind: 'created', previousOrderStatus: null, previousPaymentStatus: null } : null }),
    );
    expect(screen.getByText(/se creó el pedido ped-100001/i)).toBeInTheDocument();
    unmount();

    renderBubble(eventMessage({ orderEvent: base ? { ...base, kind: 'payment_changed', paymentStatus: 'refunded' } : null }));
    expect(screen.getByText(/pago del pedido ped-100001: /i)).toBeInTheDocument();
  });

  it('un mensaje normal sigue dibujándose como burbuja', () => {
    renderBubble(eventMessage({ type: 'text', author: 'customer', text: 'Hola, quiero la chaqueta', orderEvent: null }));
    expect(screen.getByText('Hola, quiero la chaqueta')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /ver pedido/i })).not.toBeInTheDocument();
  });

  it('el mapper conserva orderEvent y lo deja nulo en mensajes sin aviso', () => {
    const dto = {
      id: 'msg_1',
      conversationId: 'conv_1001',
      direction: 'inbound',
      author: 'customer',
      type: 'text',
      content: 'Hola',
      createdAt: '2026-10-30T15:00:00Z',
    } as const;
    expect(mapMessageDtoToViewModel(dto).orderEvent).toBeNull();
  });
});

describe('PATCH /orders/{id}/status (mock): deja el aviso solo si el pedido tiene conversación', () => {
  beforeEach(() => {
    db.reset();
  });

  const patch = (id: string, fromStatus = 'confirmed', orderStatus = 'preparing') =>
    fetch(`/api/v1/orders/${id}/status`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ orderStatus, fromStatus }),
    });

  const messagesOf = async (conversationId: string) => {
    const response = await fetch(`/api/v1/conversations/${conversationId}/messages?limit=100`);
    return ((await response.json()) as { items: { type: string; author: string; orderEvent?: { orderId: string; kind: string } | null }[] }).items;
  };

  it('con conversación: crea un mensaje order_event de sistema en esa conversación', async () => {
    const order = db.orders.find((candidate) => candidate.orderStatus === 'confirmed' && candidate.conversationId);
    expect(order).toBeDefined();
    const conversationId = order?.conversationId ?? '';
    const before = (await messagesOf(conversationId)).filter((message) => message.type === 'order_event').length;

    expect((await patch(order?.id ?? '')).status).toBe(200);

    const events = (await messagesOf(conversationId)).filter((message) => message.type === 'order_event');
    expect(events).toHaveLength(before + 1);
    const last = events[events.length - 1];
    expect(last?.author).toBe('system');
    expect(last?.orderEvent).toMatchObject({ orderId: order?.id, kind: 'status_changed' });
  });

  it('sin conversación: no inventa un aviso en ninguna conversación', async () => {
    const order = db.orders.find((candidate) => candidate.orderStatus === 'pending_confirmation' && !candidate.conversationId);
    expect(order).toBeDefined();
    const total = () => Object.values(db.conversationMessages).flat().filter((message) => message.type === 'order_event').length;
    const before = total();

    expect((await patch(order?.id ?? '', 'pending_confirmation', 'confirmed')).status).toBe(200);

    expect(total()).toBe(before);
  });
});
