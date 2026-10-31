import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { db } from './db';

type Order = components['schemas']['Order'];
type OrderStatus = Order['orderStatus'];
type Message = components['schemas']['Message'];

const PAGE_SIZE_DEFAULT = 20;

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  returned: [],
};

const notFound = () =>
  HttpResponse.json({ code: 'not_found', message: 'Pedido no encontrado', requestId: 'req_404' }, { status: 404 });

export const ordersHandlers = [
  // GET /orders
  http.get('/api/v1/orders', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const paymentStatus = url.searchParams.get('paymentStatus');
    const contactId = url.searchParams.get('contactId');
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const offset = Number(url.searchParams.get('cursor')?.replace('cur_orders_', '') ?? '0') || 0;
    const limit = Number(url.searchParams.get('limit')) || PAGE_SIZE_DEFAULT;

    let items = db.orders;
    if (status) items = items.filter((order) => order.orderStatus === status);
    if (paymentStatus) items = items.filter((order) => order.paymentStatus === paymentStatus);
    if (contactId) items = items.filter((order) => order.contactId === contactId);
    if (q) {
      items = items.filter(
        (order) => order.orderNumber.toLowerCase().includes(q) || order.contactName.toLowerCase().includes(q),
      );
    }

    const page = items.slice(offset, offset + limit);
    return HttpResponse.json({
      items: page,
      nextCursor: offset + limit < items.length ? `cur_orders_${offset + limit}` : null,
    });
  }),

  // GET /orders/{id}
  http.get('/api/v1/orders/:id', ({ params }) => {
    const order = db.orders.find((candidate) => candidate.id === params.id);
    return order ? HttpResponse.json(order) : notFound();
  }),

  // PATCH /orders/{id}/status (propuesta 0.2.0)
  http.patch('/api/v1/orders/:id/status', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as { orderStatus?: OrderStatus; fromStatus?: OrderStatus } | null;
    const order = db.orders.find((candidate) => candidate.id === params.id);
    if (!order) return notFound();
    if (!body?.orderStatus || !body.fromStatus) {
      return HttpResponse.json(
        { code: 'validation_error', message: 'Faltan orderStatus o fromStatus', requestId: 'req_422' },
        { status: 422 },
      );
    }
    if (order.orderStatus !== body.fromStatus) {
      return HttpResponse.json(
        { code: 'order_conflict', message: 'El pedido cambió mientras lo veías', requestId: 'req_409' },
        { status: 409 },
      );
    }
    if (!TRANSITIONS[order.orderStatus].includes(body.orderStatus)) {
      return HttpResponse.json(
        { code: 'invalid_transition', message: 'Transición no permitida', requestId: 'req_409b' },
        { status: 409 },
      );
    }

    const updated: Order = { ...order, orderStatus: body.orderStatus };
    db.orders = db.orders.map((candidate) => (candidate.id === updated.id ? updated : candidate));

    // Contrato aprobado: un pedido con conversación deja un aviso de sistema en ella (nunca va al cliente).
    if (updated.conversationId && db.conversations.some((conversation) => conversation.id === updated.conversationId)) {
      const now = new Date().toISOString();
      const notice: Message = {
        id: `msg_order_${updated.id}_${Date.now()}`,
        conversationId: updated.conversationId,
        direction: 'outbound',
        author: 'system',
        type: 'order_event',
        content: `Pedido ${updated.orderNumber}: ${order.orderStatus} → ${updated.orderStatus}`,
        mediaUrl: null,
        deliveryStatus: null,
        failureCode: null,
        orderEvent: {
          orderId: updated.id,
          orderNumber: updated.orderNumber,
          kind: 'status_changed',
          orderStatus: updated.orderStatus,
          previousOrderStatus: order.orderStatus,
          paymentStatus: updated.paymentStatus,
          previousPaymentStatus: order.paymentStatus,
        },
        createdAt: now,
      };
      db.conversationMessages[updated.conversationId] = [...(db.conversationMessages[updated.conversationId] ?? []), notice];
    }
    return HttpResponse.json(updated);
  }),
];
