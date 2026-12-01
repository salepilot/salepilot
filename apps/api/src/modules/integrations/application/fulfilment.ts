import { createHash } from 'node:crypto';
import { integrationNotConnected, invoiceExists, invoiceRejected, notFound, orderNotEligible, providerUnavailable, shipmentExists, shipmentRejected, validationFailed } from '../../../shared/errors.js';
import { UpstreamError } from '../../../shared/http/httpClient.js';
import { isCarrier, isInvoicer } from '../domain/rules.js';
import type { IntegrationRecord } from '../domain/types.js';
import type { FulfilmentClaims, FulfilmentOrder, FulfilmentOrders, OrderView } from './ports.js';
import { secretsOf, type Actor, type IntegrationDeps } from './useCases.js';

export interface FulfilmentDeps extends IntegrationDeps {
  orders: FulfilmentOrders;
  claims: FulfilmentClaims;
}

/** PROPUESTA (ajustable): la guía solo se crea con el pedido confirmado o en preparación. */
const SHIPMENT_ORDER_STATUSES: readonly string[] = ['confirmed', 'preparing'];

const requireOrder = async (deps: FulfilmentDeps, tenantId: string, orderId: string): Promise<FulfilmentOrder> => {
  const order = await deps.orders.find(tenantId, orderId);
  if (!order) throw notFound();
  return order;
};

/**
 * La integración que atiende la solicitud: la indicada (debe estar conectada y ser del tipo) o la única conectada. Sin ninguna, 409
 * `integration_not_connected`; con varias y sin indicar, 422.
 */
const chooseIntegration = async (deps: FulfilmentDeps, tenantId: string, kind: 'shipping' | 'invoicing', integrationId: string | undefined): Promise<IntegrationRecord> => {
  const providers = kind === 'shipping' ? (['servientrega', 'coordinadora', 'interrapidisimo'] as const) : (['siigo', 'alegra'] as const);
  const connected = await deps.store.listConnected(tenantId, providers);
  if (integrationId !== undefined) {
    const chosen = connected.find((record) => record.id === integrationId);
    if (!chosen) {
      if (connected.length === 0) throw integrationNotConnected(kind);
      throw validationFailed([{ field: 'integrationId', error: 'Elige una integración conectada de este tipo.' }]);
    }
    return chosen;
  }
  const [only, ...others] = connected;
  if (!only) throw integrationNotConnected(kind);
  if (others.length > 0) throw validationFailed([{ field: 'integrationId', error: 'Hay más de una conectada: indica cuál usar.' }]);
  return only;
};

/** El proveedor no aceptó las credenciales guardadas (cambiaron o se revocaron): la conexión queda con error y la persona las actualiza. */
const markAuthFailed = async (deps: FulfilmentDeps, record: IntegrationRecord): Promise<void> => {
  await deps.store.update(record.tenantId, record.id, { status: 'sync_error', lastErrorCode: 'invalid_credentials' }, deps.clock.now());
};

const markProviderDown = async (deps: FulfilmentDeps, record: IntegrationRecord): Promise<void> => {
  await deps.store.update(record.tenantId, record.id, { status: 'sync_error', lastErrorCode: 'provider_unavailable' }, deps.clock.now());
};

const markHealthy = async (deps: FulfilmentDeps, record: IntegrationRecord): Promise<void> => {
  const now = deps.clock.now();
  await deps.store.update(record.tenantId, record.id, { status: 'connected', lastErrorCode: null, lastSyncAt: now }, now);
};

const AUTH_FAILED_REASON = 'El proveedor no aceptó las credenciales guardadas. Actualízalas en Integraciones.';

/**
 * Crea la guía con la transportadora conectada. Orden: función del plan → pedido (404) → ya tiene guía (409) → estado y dirección
 * (409) → integración (409/422) → candado por pedido → transportadora. El proveedor rechaza con un motivo claro (422), no responde
 * (502, la conexión queda con error) o acepta: la guía se guarda de forma atómica (si otra petición ganó, 409 `shipment_exists`).
 */
export const createOrderShipment = async (deps: FulfilmentDeps, actor: Actor, orderId: string, input: { integrationId?: string | undefined }): Promise<OrderView> => {
  await deps.plan.requireFeature(actor.tenantId, 'integrations.shipping');
  const order = await requireOrder(deps, actor.tenantId, orderId);
  if (order.shipmentExists) throw shipmentExists();
  const address = order.shippingAddress;
  if (!SHIPMENT_ORDER_STATUSES.includes(order.orderStatus) || address.addressLine.trim() === '' || address.city.trim() === '') throw orderNotEligible();
  const integration = await chooseIntegration(deps, actor.tenantId, 'shipping', input.integrationId);
  if (!isCarrier(integration.provider)) throw notFound();

  if (!(await deps.claims.claim(actor.tenantId, orderId, 'shipment', deps.clock.now()))) throw shipmentExists();
  try {
    let result;
    try {
      result = await deps.gateways.createShipment(
        integration.provider,
        secretsOf(deps, integration),
        {
          reference: order.orderNumber,
          recipient: { name: order.contactName, phone: order.contactPhone },
          address: { line: address.addressLine, city: address.city, department: address.department, notes: address.notes },
          items: order.items.map((item) => ({ description: item.name, quantity: item.quantity })),
          declaredValueCop: order.subtotalCop,
        },
      );
    } catch (error) {
      if (!(error instanceof UpstreamError)) throw error;
      await markProviderDown(deps, integration);
      throw providerUnavailable();
    }
    if (result.kind === 'auth_failed') {
      await markAuthFailed(deps, integration);
      throw shipmentRejected(AUTH_FAILED_REASON);
    }
    if (result.kind === 'rejected') throw shipmentRejected(result.reason);
    await markHealthy(deps, integration);
    const saved = await deps.orders.saveShipment(actor.tenantId, orderId, {
      integrationId: integration.id,
      carrier: integration.provider,
      trackingNumber: result.trackingNumber,
      trackingUrl: result.trackingUrl,
      createdAt: deps.clock.now(),
    });
    if (saved === 'conflict') throw shipmentExists();
    return saved;
  } finally {
    await deps.claims.release(actor.tenantId, orderId, 'shipment');
  }
};

/** Mismo valor para el mismo intento de facturar el mismo pedido (≤ 30 caracteres, alfanumérico): un reintento por corte de red no duplica el documento. */
const idempotencyKeyOf = (orderId: string, attempt: number): string => `sp${createHash('sha256').update(`${orderId}:${attempt}`).digest('hex').slice(0, 24)}`;

/**
 * Emite la factura con el proveedor conectado. Solo con pago aprobado (409 `order_not_eligible`); una factura emitida o pendiente responde 409
 * `invoice_exists`, pero una `rejected` NO es una factura emitida y se reenvía con este mismo endpoint. Si el proveedor rechaza el documento, el
 * intento queda guardado en el pedido (motivo claro, nunca el texto crudo del proveedor) y se responde 422 `invoice_rejected`. SalePilot no
 * certifica la validez fiscal: la emite y la valida el proveedor ante la autoridad tributaria.
 */
export const createOrderInvoice = async (deps: FulfilmentDeps, actor: Actor, orderId: string, input: { integrationId?: string | undefined }): Promise<OrderView> => {
  await deps.plan.requireFeature(actor.tenantId, 'integrations.invoicing');
  const order = await requireOrder(deps, actor.tenantId, orderId);
  if (order.invoiceStatus === 'issued' || order.invoiceStatus === 'pending') throw invoiceExists();
  if (order.paymentStatus !== 'paid') throw orderNotEligible();
  const integration = await chooseIntegration(deps, actor.tenantId, 'invoicing', input.integrationId);
  if (!isInvoicer(integration.provider)) throw notFound();

  if (!(await deps.claims.claim(actor.tenantId, orderId, 'invoice', deps.clock.now()))) throw invoiceExists();
  try {
    const now = deps.clock.now();
    let result;
    try {
      result = await deps.gateways.issueInvoice(integration.provider, secretsOf(deps, integration), {
        reference: order.orderNumber,
        // Cada reenvío de una factura rechazada es un intento nuevo: otra clave, para que el proveedor no devuelva el rechazo anterior.
        idempotencyKey: idempotencyKeyOf(orderId, order.invoiceStatus === 'rejected' ? now.getTime() : 0),
        issuedAt: now,
        buyer: { name: order.contactName, phone: order.contactPhone, address: { line: order.shippingAddress.addressLine, city: order.shippingAddress.city, department: order.shippingAddress.department } },
        items: order.items,
        subtotalCop: order.subtotalCop,
        taxAmountCop: order.taxAmountCop,
        shippingCostCop: order.shippingCostCop,
        totalCop: order.totalCop,
      });
    } catch (error) {
      if (!(error instanceof UpstreamError)) throw error;
      await markProviderDown(deps, integration);
      throw providerUnavailable();
    }
    if (result.kind === 'auth_failed') {
      await markAuthFailed(deps, integration);
      throw invoiceRejected(AUTH_FAILED_REASON);
    }
    await markHealthy(deps, integration);
    const record = {
      integrationId: integration.id,
      provider: integration.provider,
      number: result.kind === 'rejected' ? null : result.number,
      status: result.kind === 'rejected' ? ('rejected' as const) : result.kind,
      documentUrl: result.kind === 'rejected' ? null : result.documentUrl,
      rejectionReason: result.kind === 'rejected' ? result.reason : null,
      createdAt: now,
    };
    const saved = await deps.orders.saveInvoice(actor.tenantId, orderId, record);
    if (saved === 'conflict') throw invoiceExists();
    if (result.kind === 'rejected') throw invoiceRejected(result.reason);
    return saved;
  } finally {
    await deps.claims.release(actor.tenantId, orderId, 'invoice');
  }
};
