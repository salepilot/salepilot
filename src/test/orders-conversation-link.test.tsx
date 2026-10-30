import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Order } from '@/shared/api';
import { createMoney } from '@/shared/api/money';
import { panelPath } from '@/shared/navigation';
import { mapOrderDtoToViewModel, type OrderViewModel } from '@/features/orders/api/mappers';
import { OrderTable } from '@/features/orders/components/OrderTable';
import { ordersFixture } from '@/mocks/fixtures/orders';
import { conversationsFixture } from '@/mocks/fixtures/conversations';

const EMPTY_ORDER_ITEMS: Order['items'] = [];

const baseOrder: OrderViewModel = {
  id: 'ord-1',
  orderNumber: 'PED-001',
  customerName: 'Ana Gómez',
  customerPhone: '+573001234567',
  shippingAddress: { address: 'Calle 1 # 2-3', city: 'Bogotá D.C.', department: 'Cundinamarca' },
  items: [],
  subtotal: createMoney(1000, 'COP'),
  shipping: createMoney(0, 'COP'),
  tax: createMoney(0, 'COP'),
  total: createMoney(1000, 'COP'),
  orderStatus: 'confirmed',
  paymentStatus: 'paid',
  paymentMethod: 'hosted_redirect',
  createdAt: new Date('2026-10-25T10:00:00Z'),
};

const renderTable = (order: OrderViewModel) =>
  render(
    <MemoryRouter>
      <OrderTable orders={[order]} />
    </MemoryRouter>,
  );

describe('Pedidos ↔ Conversaciones: el enlace solo existe cuando hay conversación de origen', () => {
  it('mapea conversationId y lo deja ausente cuando el pedido llegó directo desde la tienda', () => {
    const dto: Order = {
      id: 'ord-1',
      orderNumber: 'PED-001',
      contactId: 'con_1',
      contactName: 'Ana Gómez',
      contactPhone: '+573001234567',
      orderStatus: 'confirmed',
      paymentStatus: 'paid',
      items: EMPTY_ORDER_ITEMS,
      subtotalCop: 1000,
      taxAmountCop: 0,
      shippingCostCop: 0,
      totalCop: 1000,
      shippingAddress: { addressLine: 'Calle 1', city: 'Bogotá D.C.', department: 'Cundinamarca', notes: null },
      paymentMethodKind: 'hosted_redirect',
      createdAt: '2026-10-25T10:00:00Z',
    };
    expect(mapOrderDtoToViewModel({ ...dto, conversationId: 'conv_1001' }).conversationId).toBe('conv_1001');
    expect(mapOrderDtoToViewModel({ ...dto, conversationId: null }).conversationId).toBeUndefined();
    expect(mapOrderDtoToViewModel(dto).conversationId).toBeUndefined();
  });

  it('con conversación, la tabla enlaza directo a la ficha de esa conversación', () => {
    renderTable({ ...baseOrder, conversationId: 'conv_1001' });
    const link = screen.getByRole('link', { name: /ver la conversación del pedido ped-001/i });
    expect(link).toHaveAttribute('href', panelPath.conversation('conv_1001'));
  });

  it('sin conversación, la tabla no ofrece un enlace que llevaría a una lista vacía', () => {
    renderTable(baseOrder);
    expect(screen.queryByRole('link', { name: /conversación/i })).not.toBeInTheDocument();
  });

  it('las rutas de contacto y de conversación son exactas, no búsquedas por texto', () => {
    expect(panelPath.ordersOfContact('con_5001')).toBe('/orders?contactId=con_5001');
    expect(panelPath.conversation('conv_1001')).toBe('/conversations/conv_1001');
  });

  it('el mock mezcla pedidos con y sin conversación, y cada conversación existe y es del mismo contacto', () => {
    const withConversation = ordersFixture.filter((order) => order.conversationId);
    expect(withConversation.length).toBeGreaterThan(0);
    expect(ordersFixture.some((order) => order.conversationId === null)).toBe(true);
    for (const order of withConversation) {
      const conversation = conversationsFixture.find((candidate) => candidate.id === order.conversationId);
      expect(conversation?.contactId).toBe(order.contactId);
    }
  });
});

describe('GET /orders?contactId= (mock)', () => {
  it('devuelve solo los pedidos de ese contacto, aunque haya homónimos', async () => {
    const contactId = ordersFixture[1]?.contactId ?? '';
    const response = await fetch(`/api/v1/orders?contactId=${contactId}&limit=50`);
    const body = (await response.json()) as { items: { contactId: string }[] };
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items.every((order) => order.contactId === contactId)).toBe(true);
  });
});
