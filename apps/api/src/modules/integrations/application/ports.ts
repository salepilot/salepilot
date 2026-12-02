import type { components } from '@salepilot/contract';
import type {
  CarrierProvider,
  IntegrationFeature,
  IntegrationRecord,
  InvoiceProvider,
  InvoiceRequest,
  InvoiceResult,
  ProviderSecrets,
  ShipmentRequest,
  ShipmentResult,
} from '../domain/types.js';

export interface Clock {
  now(): Date;
}

/** Plan del negocio: el servidor decide el acceso (402 con código). Lo implementa `plans` vía `compose.ts`. */
export interface IntegrationEntitlements {
  requireWritable(tenantId: string): Promise<void>;
  requireFeature(tenantId: string, feature: IntegrationFeature): Promise<void>;
  requireWithinLimit(tenantId: string, key: 'connectors', currentUsage: number): Promise<void>;
}

export interface IntegrationPage {
  items: IntegrationRecord[];
  next: string | null;
}

export interface IntegrationPatch {
  name?: string;
  status?: IntegrationRecord['status'];
  lastErrorCode?: IntegrationRecord['lastErrorCode'];
  lastSyncAt?: Date | null;
  endpointUrl?: string | null;
  sealed?: Record<string, string>;
}

/** Integraciones de cada negocio. Toda consulta lleva `tenantId`. */
export interface IntegrationStore {
  /** `duplicate` si el negocio ya tiene ese proveedor (los de credenciales son uno por proveedor). */
  insert(record: IntegrationRecord): Promise<'created' | 'duplicate'>;
  find(tenantId: string, id: string): Promise<IntegrationRecord | null>;
  list(tenantId: string, query: { limit: number; cursor?: string }): Promise<IntegrationPage>;
  update(tenantId: string, id: string, patch: IntegrationPatch, now: Date): Promise<IntegrationRecord | null>;
  /** Cuántas integraciones gastan el cupo `connectors` (las desconectadas no). */
  countActive(tenantId: string): Promise<number>;
  /** Integraciones conectadas de esos proveedores, de la más antigua a la más nueva. */
  listConnected(tenantId: string, providers: readonly IntegrationRecord['provider'][]): Promise<IntegrationRecord[]>;
}

/**
 * Proveedores de envío y facturación por el cliente HTTP único (implementados, sin validar contra el proveedor). Un proveedor que no
 * responde, o que no está configurado en este entorno, lanza `UpstreamError`; una credencial rechazada NO lanza: se devuelve como resultado.
 */
export interface ProviderGateways {
  verify(provider: CarrierProvider | InvoiceProvider, secrets: ProviderSecrets): Promise<'valid' | 'rejected'>;
  createShipment(carrier: CarrierProvider, secrets: ProviderSecrets, request: ShipmentRequest): Promise<ShipmentResult>;
  issueInvoice(provider: InvoiceProvider, secrets: ProviderSecrets, request: InvoiceRequest): Promise<InvoiceResult>;
}

/** Resolución de nombres: se comprueba al crear y en cada envío que el dominio apunte solo a direcciones públicas. */
export interface HostResolver {
  addresses(host: string): Promise<string[]>;
}

/**
 * Envío firmado a un webhook propio. Lanza si no hay conexión; devuelve el estado HTTP si la hay. `address` es la dirección que ya se
 * comprobó como pública: el envío se conecta a ESA dirección y no vuelve a resolver el nombre (evita que el DNS cambie entre medias).
 */
export interface WebhookTransport {
  post(url: string, headers: Readonly<Record<string, string>>, body: string, address: string): Promise<{ status: number }>;
}

/** Pedido tal como lo necesitan la guía y la factura (lo implementa `orders` vía `compose.ts`). */
export interface FulfilmentOrder {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  contactName: string;
  contactPhone: string;
  shippingAddress: { addressLine: string; city: string; department: string; notes: string | null };
  items: Array<{ name: string; quantity: number; unitPriceCop: number; totalPriceCop: number }>;
  subtotalCop: number;
  taxAmountCop: number;
  shippingCostCop: number;
  totalCop: number;
  shipmentExists: boolean;
  /** Estado de la factura del pedido; `null` si no tiene. */
  invoiceStatus: 'pending' | 'issued' | 'rejected' | null;
}

export type OrderView = components['schemas']['Order'];

export interface FulfilmentOrders {
  find(tenantId: string, orderId: string): Promise<FulfilmentOrder | null>;
  /** Guarda la guía; `conflict` si el pedido ya no la admite (otra petición ganó o cambió de estado). */
  saveShipment(
    tenantId: string,
    orderId: string,
    shipment: { integrationId: string; carrier: CarrierProvider; trackingNumber: string; trackingUrl: string | null; createdAt: Date },
  ): Promise<OrderView | 'conflict'>;
  saveInvoice(
    tenantId: string,
    orderId: string,
    invoice: { integrationId: string; provider: InvoiceProvider; number: string | null; status: 'pending' | 'issued' | 'rejected'; documentUrl: string | null; rejectionReason: string | null; createdAt: Date },
  ): Promise<OrderView | 'conflict'>;
}

/** Candado por pedido y tipo: dos peticiones iguales a la vez no piden dos guías ni dos facturas al proveedor. */
export interface FulfilmentClaims {
  claim(tenantId: string, orderId: string, kind: 'shipment' | 'invoice', now: Date): Promise<boolean>;
  release(tenantId: string, orderId: string, kind: 'shipment' | 'invoice'): Promise<void>;
}
