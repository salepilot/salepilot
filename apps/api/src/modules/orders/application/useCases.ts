import {
  forbidden,
  insufficientStock,
  invalidTransition,
  notFound,
  orderConflict,
  outOfStock,
  tooManyPendingOrders,
  unauthenticated,
  validationFailed,
} from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { ORDER_LIMITS, UNPAID_CANCEL_REASON, UNPAID_ORDER_TTL_HOURS, canTransition, formatOrderNumber } from '../domain/rules.js';
import type { InvoiceRecord, OrderFilter, OrderRecord, OrderStatus, OrderView, PaymentMethodKind, ShipmentRecord } from '../domain/types.js';
import { orderNoticeOf, type NoticeChange } from '../domain/notices.js';
import type { Clock, ContactGateway, ConversationOrigin, OrderAccess, OrderNotifier, OrderStore, PaymentGateway, PaymentPatch, ShopTenant, StockLedger, WriteGate } from './ports.js';

export interface OrderDeps {
  orders: OrderStore;
  stock: StockLedger;
  contacts: ContactGateway;
  payments: PaymentGateway;
  access: OrderAccess;
  shops: ShopTenant;
  gate: WriteGate;
  notices: OrderNotifier;
  /** Conversación de origen del pedido (conversaciones, vía `compose.ts`). */
  origin: ConversationOrigin;
  clock: Clock;
}

export const toOrderView = (order: OrderRecord): OrderView => ({
  id: order.id,
  orderNumber: order.orderNumber,
  contactId: order.contactId,
  conversationId: order.conversationId,
  contactName: order.contactName,
  contactPhone: order.contactPhone,
  orderStatus: order.orderStatus,
  paymentStatus: order.paymentStatus,
  items: order.items,
  subtotalCop: order.subtotalCop,
  taxAmountCop: order.taxAmountCop,
  shippingCostCop: order.shippingCostCop,
  totalCop: order.totalCop,
  shippingAddress: order.shippingAddress,
  paymentMethodKind: order.paymentMethodKind,
  trackingNumber: order.trackingNumber,
  carrier: order.carrier,
  shipment: order.shipment ? { ...order.shipment, createdAt: order.shipment.createdAt.toISOString() } : null,
  invoice: order.invoice ? { ...order.invoice, createdAt: order.invoice.createdAt.toISOString() } : null,
  createdAt: order.createdAt.toISOString(),
  paidAt: order.paidAt ? order.paidAt.toISOString() : null,
  refundedCop: order.refundedCop,
  termsAcceptedAt: order.termsAcceptedAt?.toISOString() ?? null,
  dataProcessingAcceptedAt: order.dataProcessingAcceptedAt?.toISOString() ?? null,
  policiesVersion: order.policiesVersion,
});

// ---------------------------------------------------------------------------
// Crear el pedido (lo llama `completeCheckout` por un puerto; el servidor ya validó y calculó todo)
// ---------------------------------------------------------------------------

export interface PlaceOrderInput {
  tenantId: string;
  checkoutId: string;
  contact: { fullName: string; phone: string; email: string };
  shippingAddress: { addressLine: string; city: string; department: string; notes: string | null };
  items: Array<{ productId: string; variantId: string; name: string; quantity: number; unitPriceCop: number; totalPriceCop: number; tracked: boolean }>;
  subtotalCop: number;
  taxAmountCop: number;
  shippingCostCop: number;
  totalCop: number;
  paymentMethodKind: PaymentMethodKind;
  acceptedAt: Date;
  policiesVersion: number;
}

export interface PlacedOrder {
  order: OrderView;
  accessToken: string;
}

/** El pedido como lo ve quien compra sin cuenta: sin los identificadores internos del negocio. */
const toStoreOrderView = (order: OrderRecord): OrderView => ({ ...toOrderView(order), contactId: '', conversationId: null });

const placed = (deps: OrderDeps, order: OrderRecord): PlacedOrder => ({
  order: toStoreOrderView(order),
  accessToken: deps.access.tokenFor(order.id),
});

/** Avisa al panel una sola vez por cambio (el cambio ya está guardado). Un fallo del aviso no revierte el pedido. */
const announceOrder = async (deps: OrderDeps, order: OrderRecord, change: NoticeChange): Promise<void> => {
  try {
    await deps.notices.notify(orderNoticeOf(order, change, deps.clock.now()));
  } catch {
    process.stderr.write('No se pudo avisar el cambio de un pedido.\n');
  }
};

/** Un pedido por checkout y negocio: repetir devuelve el que ya existe. */
export const findOrderByCheckout = async (deps: OrderDeps, tenantId: string, checkoutId: string): Promise<PlacedOrder | null> => {
  const existing = await deps.orders.findByCheckout(tenantId, checkoutId);
  return existing ? placed(deps, existing) : null;
};

/**
 * Orden: contacto → inventario → pedido. El inventario se descuenta de forma atómica antes de insertar; si el pedido no se
 * puede guardar (o ya lo creó otra petición igual) se devuelve. El índice único por checkout decide quién gana una carrera.
 * Nunca se marca `paid`: el pago lo confirma la pasarela (B13). Contra entrega nace `pay_on_delivery`.
 */
export const placeOrder = async (deps: OrderDeps, input: PlaceOrderInput): Promise<PlacedOrder> => {
  const already = await findOrderByCheckout(deps, input.tenantId, input.checkoutId);
  if (already) return already;

  const contact = await deps.contacts.findOrCreate(input.tenantId, {
    fullName: input.contact.fullName,
    phone: input.contact.phone,
    email: input.contact.email,
  });

  // Sin cuenta ni pago previo, el tope por teléfono limita que alguien agote el inventario con pedidos que no pagará.
  if ((await deps.orders.countPendingByPhone(input.tenantId, contact.phone)) >= ORDER_LIMITS.maxPendingPerPhone) {
    const raced = await findOrderByCheckout(deps, input.tenantId, input.checkoutId);
    if (raced) return raced;
    throw tooManyPendingOrders();
  }

  // La compra se ata a la conversación abierta del contacto si la hay. Un fallo aquí nunca frena una venta.
  const conversationId = await deps.origin.originOf(input.tenantId, contact.id).catch(() => null);

  const stockLines = input.items.filter((item) => item.tracked).map((item) => ({ productId: item.productId, variantId: item.variantId, quantity: item.quantity }));
  if (stockLines.length > 0) {
    const reserved = await deps.stock.reserve(input.tenantId, stockLines);
    if (!reserved.ok) {
      // Si otra petición igual ya creó el pedido, esa es la respuesta; si no, de verdad falta inventario.
      const raced = await findOrderByCheckout(deps, input.tenantId, input.checkoutId);
      if (raced) return raced;
      throw reserved.available === 0 ? outOfStock() : insufficientStock(reserved.available);
    }
  }

  /** El pedido todavía no existe: si algo falla desde aquí, el inventario descontado vuelve. */
  const giveStockBack = async (): Promise<void> => {
    if (stockLines.length > 0) await deps.stock.release(input.tenantId, stockLines);
  };
  const now = deps.clock.now();
  const draft: Omit<OrderRecord, 'orderNumber'> = {
    id: newId('ord'),
    tenantId: input.tenantId,
    checkoutId: input.checkoutId,
    contactId: contact.id,
    conversationId,
    // El nombre es el que escribió quien compra: el del contacto ya registrado con ese teléfono puede ser de otra persona.
    contactName: input.contact.fullName.trim(),
    contactPhone: contact.phone,
    orderStatus: 'pending_confirmation',
    paymentStatus: input.paymentMethodKind === 'cash_on_delivery' ? 'pay_on_delivery' : 'pending',
    items: input.items.map((item) => ({ id: item.productId, name: item.name, quantity: item.quantity, unitPriceCop: item.unitPriceCop, totalPriceCop: item.totalPriceCop })),
    subtotalCop: input.subtotalCop,
    taxAmountCop: input.taxAmountCop,
    shippingCostCop: input.shippingCostCop,
    totalCop: input.totalCop,
    shippingAddress: input.shippingAddress,
    paymentMethodKind: input.paymentMethodKind,
    trackingNumber: null,
    carrier: null,
    cancelReason: null,
    stockLines,
    stockReleased: false,
    termsAcceptedAt: input.acceptedAt,
    dataProcessingAcceptedAt: input.acceptedAt,
    policiesVersion: input.policiesVersion,
    createdAt: now,
    paidAt: null,
    paymentReference: null,
    refundedCop: 0,
    shipment: null,
    invoice: null,
  };

  let order: OrderRecord;
  let inserted: 'created' | 'exists';
  try {
    order = { ...draft, orderNumber: formatOrderNumber(await deps.orders.nextSequence(input.tenantId)) };
    inserted = await deps.orders.insert(order);
  } catch (error) {
    await giveStockBack();
    throw error;
  }
  if (inserted === 'exists') {
    await giveStockBack();
    const winner = await findOrderByCheckout(deps, input.tenantId, input.checkoutId);
    if (!winner) throw notFound();
    return winner;
  }
  await announceOrder(deps, order, 'created');
  return placed(deps, order);
};

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

export const listOrders = async (
  deps: OrderDeps,
  tenantId: string,
  query: { status?: OrderStatus | undefined; paymentStatus?: OrderFilter['paymentStatus'] | undefined; contactId?: string | undefined; q?: string | undefined; cursor?: string | undefined; limit?: number | undefined },
): Promise<{ items: OrderView[]; nextCursor: string | null }> => {
  const limit = Math.min(Math.max(query.limit ?? ORDER_LIMITS.pageSize, 1), ORDER_LIMITS.maxPageSize);
  const text = (query.q ?? '').slice(0, ORDER_LIMITS.searchMax).trim();
  const filter: OrderFilter = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
    ...(query.contactId ? { contactId: query.contactId } : {}),
    ...(text ? { text } : {}),
  };
  const page = await deps.orders.list(tenantId, filter, { limit, ...(query.cursor ? { cursor: query.cursor } : {}) });
  return { items: page.items.map(toOrderView), nextCursor: page.next };
};

/** Detalle del panel: además lleva `paymentAlert` si hay dinero por reembolsar. La tienda pública nunca lo recibe. */
export const getOrder = async (deps: OrderDeps, tenantId: string, id: string): Promise<OrderView> => {
  const order = await deps.orders.findById(tenantId, id);
  if (!order) throw notFound();
  return { ...toOrderView(order), paymentAlert: await deps.payments.alertFor(tenantId, id) };
};

/** Pedido tal como está guardado (la guía y la factura de B17 lo leen); `null` si no es de este negocio. */
export const findOrderRecord = (deps: OrderDeps, tenantId: string, id: string): Promise<OrderRecord | null> => deps.orders.findById(tenantId, id);

/** Guarda la guía creada con una transportadora (solo con el pedido confirmado o en preparación y sin otra guía). `conflict` si ya no cumple. */
export const attachShipment = async (
  deps: OrderDeps,
  tenantId: string,
  id: string,
  shipment: Omit<ShipmentRecord, 'status'>,
): Promise<OrderView | 'conflict'> => {
  const updated = await deps.orders.setShipment(tenantId, id, { ...shipment, status: 'created' }, ['confirmed', 'preparing']);
  return updated ? getOrder(deps, tenantId, id) : 'conflict';
};

/** Guarda el resultado de la factura (emitida, pendiente o rechazada). `conflict` si el pedido ya no está pagado o ya tiene una vigente. */
export const attachInvoice = async (deps: OrderDeps, tenantId: string, id: string, invoice: InvoiceRecord): Promise<OrderView | 'conflict'> => {
  const updated = await deps.orders.setInvoice(tenantId, id, invoice);
  return updated ? getOrder(deps, tenantId, id) : 'conflict';
};

/** Referencia del cobro en la pasarela que pagó el pedido; `null` si no se pagó en línea. */
export const getPaymentReference = async (deps: OrderDeps, tenantId: string, id: string): Promise<string | null> =>
  (await deps.orders.findById(tenantId, id))?.paymentReference ?? null;

/** Los totales del contacto se recalculan completos (no se incrementan): repetirlo da el mismo resultado (5C). */
export const refreshContactTotals = async (deps: Pick<OrderDeps, 'orders' | 'contacts'>, tenantId: string, contactId: string): Promise<void> => {
  const totals = await deps.orders.totalsFor(tenantId, contactId);
  await deps.contacts.setTotals(tenantId, contactId, totals);
};

export interface HistoricalOrderInput
  extends Pick<
    OrderRecord,
    | 'orderNumber'
    | 'orderStatus'
    | 'paymentStatus'
    | 'paymentMethodKind'
    | 'shippingAddress'
    | 'shippingCostCop'
    | 'taxAmountCop'
    | 'trackingNumber'
    | 'carrier'
    | 'createdAt'
    | 'paidAt'
  > {
  contact: { id: string; fullName: string; phone: string };
  items: Array<{ name: string; quantity: number; unitPriceCop: number }>;
}

/**
 * Pedido histórico (importación): no descuenta inventario, no cobra, no envía avisos ni activa al bot. Los precios
 * unitarios ya incluyen el impuesto. `false` si el número ya existía.
 */
export const importOrder = async (deps: Pick<OrderDeps, 'orders'>, tenantId: string, input: HistoricalOrderInput): Promise<boolean> => {
  const id = newId('ord');
  const items = input.items.map((item, index) => ({
    id: `${id}_${index + 1}`,
    name: item.name,
    quantity: item.quantity,
    unitPriceCop: item.unitPriceCop,
    totalPriceCop: item.quantity * item.unitPriceCop,
  }));
  const itemsTotal = items.reduce((total, item) => total + item.totalPriceCop, 0);
  const result = await deps.orders.insert({
    id,
    tenantId,
    orderNumber: input.orderNumber,
    checkoutId: `import:${input.orderNumber}`,
    contactId: input.contact.id,
    conversationId: null,
    contactName: input.contact.fullName,
    contactPhone: input.contact.phone,
    orderStatus: input.orderStatus,
    paymentStatus: input.paymentStatus,
    items,
    subtotalCop: itemsTotal - input.taxAmountCop,
    taxAmountCop: input.taxAmountCop,
    shippingCostCop: input.shippingCostCop,
    totalCop: itemsTotal + input.shippingCostCop,
    shippingAddress: input.shippingAddress,
    paymentMethodKind: input.paymentMethodKind,
    trackingNumber: input.trackingNumber,
    carrier: input.carrier,
    cancelReason: null,
    stockLines: [],
    stockReleased: false,
    termsAcceptedAt: null,
    dataProcessingAcceptedAt: null,
    policiesVersion: null,
    imported: true,
    createdAt: input.createdAt,
    paidAt: input.paidAt,
    paymentReference: null,
    refundedCop: 0,
    shipment: null,
    invoice: null,
  });
  return result === 'created';
};

export const updateOrderStatus = async (
  deps: OrderDeps,
  actor: { tenantId: string; role: string },
  id: string,
  input: {
    orderStatus: OrderStatus;
    fromStatus: OrderStatus;
    cancelReason?: string | null | undefined;
    trackingNumber?: string | null | undefined;
    carrier?: string | null | undefined;
  },
): Promise<OrderView> => {
  // Cancelar lo ya vendido no depende del plan: es un derecho del comprador (retracto y reversión del pago).
  if (input.orderStatus !== 'cancelled') await deps.gate.requireWritable(actor.tenantId);
  const order = await deps.orders.findById(actor.tenantId, id);
  if (!order) throw notFound();

  // Cancelar solo owner y admin (contrato). Se comprueba antes del estado para no revelar nada a quien no puede.
  if (input.orderStatus === 'cancelled' && actor.role !== 'owner' && actor.role !== 'admin') throw forbidden();
  if (order.orderStatus !== input.fromStatus) throw orderConflict(order.orderStatus);
  if (!canTransition(order.orderStatus, input.orderStatus)) throw invalidTransition(order.orderStatus, input.orderStatus);

  const problems = [
    ...(input.cancelReason && input.cancelReason.length > 300 ? [{ field: 'cancelReason', error: 'Usa como máximo 300 caracteres.' }] : []),
    ...(input.trackingNumber && input.trackingNumber.length > 100 ? [{ field: 'trackingNumber', error: 'Usa como máximo 100 caracteres.' }] : []),
    ...(input.carrier && input.carrier.length > 100 ? [{ field: 'carrier', error: 'Usa como máximo 100 caracteres.' }] : []),
  ];
  if (problems.length > 0) throw validationFailed(problems);

  const updated = await deps.orders.transition(actor.tenantId, id, order.orderStatus, {
    orderStatus: input.orderStatus,
    ...(input.orderStatus === 'cancelled' ? { cancelReason: input.cancelReason?.trim() || null } : {}),
    ...(input.orderStatus === 'shipped'
      ? { trackingNumber: input.trackingNumber?.trim() || null, carrier: input.carrier?.trim() || null }
      : {}),
  });
  if (!updated) {
    const current = await deps.orders.findById(actor.tenantId, id);
    throw current ? orderConflict(current.orderStatus) : notFound();
  }

  if (input.orderStatus === 'cancelled') await releaseCancelled(deps, updated);
  await refreshContactTotals(deps, actor.tenantId, updated.contactId);
  await announceOrder(deps, updated, 'status');
  return toOrderView(updated);
};

/** Cancelar devuelve el inventario que se descontó al comprar (una sola vez) y cierra los cobros pendientes. */
const releaseCancelled = async (deps: OrderDeps, order: OrderRecord): Promise<void> => {
  if (order.stockLines.length > 0 && (await deps.orders.markStockReleased(order.tenantId, order.id))) {
    await deps.stock.release(order.tenantId, order.stockLines);
  }
  await deps.payments.onCancelled(order.tenantId, order.id);
};

/** Trabajo programado: cancela los pedidos sin confirmar cuyo pago no llegó en el plazo y devuelve su inventario. */
export const cancelUnpaidOrders = async (deps: OrderDeps): Promise<{ cancelled: number }> => {
  const now = deps.clock.now().getTime();
  const before = (hours: number): Date => new Date(now - hours * 3_600_000);
  const due = await deps.orders.listExpiredUnpaid(
    {
      hosted_redirect: before(UNPAID_ORDER_TTL_HOURS.hosted_redirect),
      bank_transfer: before(UNPAID_ORDER_TTL_HOURS.bank_transfer),
      cash_voucher: before(UNPAID_ORDER_TTL_HOURS.cash_voucher),
    },
    ORDER_LIMITS.cancelUnpaidBatch,
  );
  let cancelled = 0;
  for (const { tenantId, id } of due) {
    const order = await deps.orders.cancelUnpaid(tenantId, id, UNPAID_CANCEL_REASON);
    if (!order) continue;
    await releaseCancelled(deps, order);
    await refreshContactTotals(deps, tenantId, order.contactId);
    await announceOrder(deps, order, 'status');
    cancelled += 1;
  }
  return { cancelled };
};

// ---------------------------------------------------------------------------
// Pago (lo aplica el módulo de pagos por un puerto cuando la pasarela informa un resultado)
// ---------------------------------------------------------------------------

/** Lo que la pasarela informó. El pedido solo llega a `paid` por aquí: nunca por el navegador ni por el bot. */
export type PaymentOutcome =
  | { kind: 'paid'; reference: string; at: Date }
  | { kind: 'failed' }
  | { kind: 'expired' }
  | { kind: 'refunded'; reference: string };

/**
 * Aplica el resultado de un pago con compare-and-set sobre el estado de pago: repetirlo da el mismo resultado y un evento
 * tardío no revierte un pago (un rechazo no desaprueba un pedido pagado). Tras un cambio, los totales del contacto se
 * recalculan completos (5C). `false` si el pedido no existe o ya no estaba en un estado que admita el cambio.
 */
export const applyPaymentOutcome = async (deps: OrderDeps, tenantId: string, orderId: string, outcome: PaymentOutcome): Promise<boolean> => {
  const updated = await deps.orders.applyPayment(tenantId, orderId, patchFor(outcome));
  if (!updated) return false;
  await refreshContactTotals(deps, tenantId, updated.contactId);
  await announceOrder(deps, updated, outcome.kind === 'paid' ? 'paid' : 'payment');
  return true;
};

/** Suma un reembolso confirmado y recalcula los totales del contacto (5C). `false` si el pedido no lo admite. */
export const applyOrderRefund = async (deps: OrderDeps, tenantId: string, orderId: string, amountCop: number): Promise<boolean> => {
  const updated = await deps.orders.applyRefund(tenantId, orderId, amountCop);
  if (!updated) return false;
  await refreshContactTotals(deps, tenantId, updated.contactId);
  await announceOrder(deps, updated, 'payment');
  return true;
};

const patchFor = (outcome: PaymentOutcome): PaymentPatch => {
  switch (outcome.kind) {
    case 'paid':
      // Pagar en línea es pagar por pasarela, aunque el pedido naciera como transferencia y se cobrara con un enlace.
      return { from: ['pending', 'authorized', 'failed', 'expired'], paymentStatus: 'paid', paidAt: outcome.at, paymentReference: outcome.reference, paymentMethodKind: 'hosted_redirect' };
    case 'failed':
      return { from: ['pending', 'authorized'], paymentStatus: 'failed' };
    case 'expired':
      return { from: ['pending', 'authorized'], paymentStatus: 'expired' };
    case 'refunded':
      return { from: ['paid', 'partially_refunded'], paymentStatus: 'refunded', requireReference: outcome.reference, refundedToTotal: true };
  }
};

// ---------------------------------------------------------------------------
// Tienda: consultar el pedido sin cuenta
// ---------------------------------------------------------------------------

/** Cambia el token del pedido por una sesión corta. Un token inválido es 404: no revela si el pedido existe. */
export const createOrderAccessSession = async (
  deps: OrderDeps,
  host: string,
  orderId: string,
  token: string,
): Promise<{ value: string; expiresAt: Date }> => {
  const shop = await deps.shops.resolve(host);
  const order = await deps.orders.findById(shop.tenantId, orderId);
  if (!order || !deps.access.verifyToken(order.id, token)) throw notFound();
  return deps.access.sessionFor(order.id, deps.clock.now());
};

export const getStoreOrder = async (deps: OrderDeps, host: string, orderId: string, session: string | undefined): Promise<OrderView> => {
  const shop = await deps.shops.resolve(host);
  if (!deps.access.verifySession(orderId, session, deps.clock.now())) throw unauthenticated();
  const order = await deps.orders.findById(shop.tenantId, orderId);
  if (!order) throw notFound();
  return toStoreOrderView(order);
};
