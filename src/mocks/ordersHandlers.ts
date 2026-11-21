import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { db } from './db';
import { getDevState } from './devState';
import { paymentAlertOf } from './paymentRefundsHandlers';

type Order = components['schemas']['Order'];
type OrderStatus = Order['orderStatus'];
type Message = components['schemas']['Message'];
type Integration = components['schemas']['Integration'];
type IntegrationProvider = Integration['provider'];
type Shipment = components['schemas']['OrderShipment'];
type Invoice = components['schemas']['OrderInvoice'];

const SHIPPING_PROVIDERS: readonly IntegrationProvider[] = ['servientrega', 'coordinadora', 'interrapidisimo'];
const INVOICING_PROVIDERS: readonly IntegrationProvider[] = ['siigo', 'alegra'];
const CARRIER_NAMES: Partial<Record<IntegrationProvider, string>> = {
  servientrega: 'Servientrega',
  coordinadora: 'Coordinadora',
  interrapidisimo: 'Interrapidísimo',
};
/** Para probar el rechazo del proveedor: una dirección que contenga este texto no tiene cobertura. */
export const MOCK_UNCOVERED_ADDRESS = 'sin cobertura';
/** Para probar el rechazo de la factura: una dirección que contenga este texto deja los datos fiscales incompletos. */
export const MOCK_INCOMPLETE_TAX_DATA = 'sin datos fiscales';

const apiError = (status: number, code: string, message: string) =>
  HttpResponse.json({ code, message, requestId: `req_${status}_${code}` }, { status });

/** Integraciones conectadas del tipo pedido; si hay varias, hay que indicar cuál con integrationId. */
const pickIntegration = (providers: readonly IntegrationProvider[], integrationId: string | undefined) => {
  const connected = db.integrations.filter((integration) => providers.includes(integration.provider) && integration.status === 'connected');
  if (connected.length === 0) return { error: apiError(409, 'integration_not_connected', 'No hay una integración conectada para esto') };
  if (connected.length > 1 && !integrationId) return { error: apiError(422, 'validation_error', 'Indica con qué integración hacerlo') };
  const chosen = integrationId ? connected.find((integration) => integration.id === integrationId) : connected[0];
  if (!chosen) return { error: apiError(422, 'validation_error', 'La integración indicada no está conectada') };
  return { integration: chosen };
};

const saveOrder = (updated: Order) => {
  db.orders = db.orders.map((candidate) => (candidate.id === updated.id ? updated : candidate));
};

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
    // La alerta de pago solo viaja en el detalle del panel.
    return order ? HttpResponse.json({ ...order, paymentAlert: paymentAlertOf(order.id) }) : notFound();
  }),

  // POST /orders/{id}/payment-link (WS4 · cobro en conversación): enlace de pago para ofrecerlo en el chat.
  http.post('/api/v1/orders/:id/payment-link', ({ params }) => {
    const dev = getDevState();
    const order = db.orders.find((candidate) => candidate.id === params.id);
    if (!order) return notFound();

    if (order.paymentStatus === 'paid') return apiError(409, 'already_paid', 'El pedido ya está pagado');
    const chargeable: readonly Order['paymentStatus'][] = ['pending', 'authorized', 'failed', 'expired'];
    if (!chargeable.includes(order.paymentStatus)) {
      return apiError(409, 'order_not_eligible', 'Este pedido no admite un enlace de pago');
    }

    const now = new Date().toISOString();
    const url = `https://pasarela.ejemplo.co/pay/${order.id}`;
    const expiresAt = new Date(Date.now() + 24 * 3600000).toISOString();

    // Escenario «Pago pendiente» deja el cobro esperando; por defecto el mock simula que la pasarela
    // confirma el pago: el pedido pasa a pagado y se emite el aviso en la conversación (el bot no confirma).
    const previousPaymentStatus = order.paymentStatus;
    const paidNow = !dev.scenarios.paymentPending;
    const updated: Order = paidNow
      ? {
          ...order,
          paymentStatus: 'paid',
          paidAt: now,
          orderStatus: order.orderStatus === 'pending_confirmation' ? 'confirmed' : order.orderStatus,
        }
      : { ...order, paymentStatus: order.paymentStatus === 'authorized' ? 'pending' : order.paymentStatus };
    saveOrder(updated);

    if (paidNow && updated.conversationId && db.conversations.some((conversation) => conversation.id === updated.conversationId)) {
      const notice: Message = {
        id: `msg_payment_${updated.id}_${Date.now()}`,
        conversationId: updated.conversationId,
        direction: 'outbound',
        author: 'system',
        type: 'order_event',
        content: `Pago del pedido ${updated.orderNumber}: ${previousPaymentStatus} → paid`,
        mediaUrl: null,
        deliveryStatus: null,
        failureCode: null,
        orderEvent: {
          orderId: updated.id,
          orderNumber: updated.orderNumber,
          kind: 'payment_changed',
          orderStatus: updated.orderStatus,
          previousOrderStatus: order.orderStatus,
          paymentStatus: 'paid',
          previousPaymentStatus,
        },
        createdAt: now,
      };
      db.conversationMessages[updated.conversationId] = [...(db.conversationMessages[updated.conversationId] ?? []), notice];
    }

    return HttpResponse.json({ url, expiresAt, order: updated }, { status: 201 });
  }),

  // POST /orders/{id}/shipment (propuesta 0.3.0): guía con la transportadora conectada
  http.post('/api/v1/orders/:id/shipment', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as { integrationId?: string } | null;
    const order = db.orders.find((candidate) => candidate.id === params.id);
    if (!order) return notFound();
    if (order.shipment) return apiError(409, 'shipment_exists', 'El pedido ya tiene una guía');
    if (order.orderStatus !== 'confirmed' && order.orderStatus !== 'preparing') {
      return apiError(409, 'order_not_eligible', 'Solo se crea la guía de un pedido confirmado o en preparación');
    }
    const picked = pickIntegration(SHIPPING_PROVIDERS, body?.integrationId);
    if (picked.error) return picked.error;
    if (order.shippingAddress.addressLine.toLowerCase().includes(MOCK_UNCOVERED_ADDRESS)) {
      return apiError(422, 'shipment_rejected', 'La transportadora no tiene cobertura en esa dirección');
    }
    const carrier = picked.integration.provider;
    if (carrier !== 'servientrega' && carrier !== 'coordinadora' && carrier !== 'interrapidisimo') {
      return apiError(422, 'validation_error', 'La integración no es una transportadora');
    }
    const trackingNumber = String(2200000000 + (Date.now() % 100000000));
    const shipment: Shipment = {
      integrationId: picked.integration.id,
      carrier,
      trackingNumber,
      trackingUrl: `https://example.com/rastreo/${carrier}?guia=${trackingNumber}`,
      status: 'created',
      createdAt: new Date().toISOString(),
    };
    const updated: Order = { ...order, shipment, trackingNumber, carrier: CARRIER_NAMES[carrier] ?? carrier };
    saveOrder(updated);
    return HttpResponse.json(updated, { status: 201 });
  }),

  // POST /orders/{id}/invoice (propuesta 0.3.0): factura electrónica con el proveedor conectado
  http.post('/api/v1/orders/:id/invoice', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as { integrationId?: string } | null;
    const order = db.orders.find((candidate) => candidate.id === params.id);
    if (!order) return notFound();
    // Una factura rechazada no es una factura emitida: se puede reenviar con el mismo endpoint.
    if (order.invoice && order.invoice.status !== 'rejected') return apiError(409, 'invoice_exists', 'El pedido ya tiene factura');
    if (order.paymentStatus !== 'paid') return apiError(409, 'order_not_eligible', 'Solo se factura un pedido con pago aprobado');
    const picked = pickIntegration(INVOICING_PROVIDERS, body?.integrationId);
    if (picked.error) return picked.error;
    if ((order.shippingAddress.notes ?? '').toLowerCase().includes(MOCK_INCOMPLETE_TAX_DATA) || order.shippingAddress.addressLine.toLowerCase().includes(MOCK_INCOMPLETE_TAX_DATA)) {
      return apiError(422, 'invoice_rejected', 'El proveedor rechazó el documento: faltan datos fiscales del comprador');
    }
    const provider = picked.integration.provider;
    if (provider !== 'siigo' && provider !== 'alegra') return apiError(422, 'validation_error', 'La integración no es de facturación');
    const number = `FE-${1000 + db.orders.filter((candidate) => candidate.invoice).length}`;
    const invoice: Invoice = {
      integrationId: picked.integration.id,
      provider,
      number,
      status: 'issued',
      documentUrl: `https://example.com/facturas/${number}.pdf`,
      rejectionReason: null,
      createdAt: new Date().toISOString(),
    };
    const updated: Order = { ...order, invoice };
    saveOrder(updated);
    return HttpResponse.json(updated, { status: 201 });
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
