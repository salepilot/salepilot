import type { components } from '@salepilot/contract';

export type OrderView = components['schemas']['Order'];
export type OrderStatus = OrderView['orderStatus'];
export type PaymentStatus = OrderView['paymentStatus'];
export type PaymentMethodKind = OrderView['paymentMethodKind'];
export const PAYMENT_METHOD_KINDS: readonly PaymentMethodKind[] = ['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher'];

/** Guía creada con una transportadora conectada (B17). */
export interface ShipmentRecord {
  integrationId: string;
  carrier: 'servientrega' | 'coordinadora' | 'interrapidisimo';
  trackingNumber: string;
  trackingUrl: string | null;
  status: 'created' | 'in_transit' | 'delivered' | 'incident';
  createdAt: Date;
}

/** Factura electrónica con el proveedor conectado (B17). `rejected` no es una factura emitida: se reenvía. */
export interface InvoiceRecord {
  integrationId: string;
  provider: 'siigo' | 'alegra';
  number: string | null;
  status: 'pending' | 'issued' | 'rejected';
  documentUrl: string | null;
  rejectionReason: string | null;
  createdAt: Date;
}

export interface OrderItem {
  /** Id del producto (el nombre ya lleva la variante). */
  id: string;
  name: string;
  quantity: number;
  unitPriceCop: number;
  totalPriceCop: number;
}

export interface OrderAddress {
  addressLine: string;
  city: string;
  department: string;
  notes: string | null;
}

/**
 * Pedido. Nace de un borrador de checkout (`checkoutId` es único por negocio: completar es idempotente) con los precios,
 * impuestos y envío que calculó el servidor. Guarda una copia del nombre y el teléfono del comprador; al suprimir al
 * contacto esa copia se anonimiza.
 */
export interface OrderRecord {
  id: string;
  tenantId: string;
  orderNumber: string;
  checkoutId: string;
  contactId: string;
  conversationId: string | null;
  contactName: string;
  contactPhone: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  items: OrderItem[];
  subtotalCop: number;
  taxAmountCop: number;
  shippingCostCop: number;
  totalCop: number;
  shippingAddress: OrderAddress;
  paymentMethodKind: PaymentMethodKind;
  trackingNumber: string | null;
  carrier: string | null;
  cancelReason: string | null;
  /** Líneas con inventario controlado: lo que se descontó y se devuelve si el pedido se cancela. */
  stockLines: Array<{ productId: string; variantId: string; quantity: number }>;
  stockReleased: boolean;
  /** `null` en los pedidos históricos importados: no hay una aceptación que probar y no se inventa. */
  termsAcceptedAt: Date | null;
  dataProcessingAcceptedAt: Date | null;
  policiesVersion: number | null;
  /** Pedido histórico traído por importación: no reserva inventario, no se cobra ni vence por falta de pago. */
  imported?: boolean;
  createdAt: Date;
  paidAt: Date | null;
  /** Referencia del cobro en la pasarela que pagó el pedido; solo existe si se pagó en línea (B13). */
  paymentReference: string | null;
  /** Pesos ya devueltos y confirmados. Con `partially_refunded` aportan a los totales del contacto `totalCop - refundedCop`. */
  refundedCop: number;
  /** Guía y factura (B17); `null` mientras no existan. */
  shipment: ShipmentRecord | null;
  invoice: InvoiceRecord | null;
}

export interface OrderFilter {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  contactId?: string;
  text?: string;
}
