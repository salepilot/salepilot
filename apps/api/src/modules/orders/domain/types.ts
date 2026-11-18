import type { components } from '@salepilot/contract';

export type OrderView = components['schemas']['Order'];
export type OrderStatus = OrderView['orderStatus'];
export type PaymentStatus = OrderView['paymentStatus'];
export type PaymentMethodKind = OrderView['paymentMethodKind'];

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
  termsAcceptedAt: Date;
  dataProcessingAcceptedAt: Date;
  policiesVersion: number;
  createdAt: Date;
  paidAt: Date | null;
  /** Referencia del cobro en la pasarela que pagó el pedido; solo existe si se pagó en línea (B13). */
  paymentReference: string | null;
  /** Pesos ya devueltos y confirmados. Con `partially_refunded` aportan a los totales del contacto `totalCop - refundedCop`. */
  refundedCop: number;
}

export interface OrderFilter {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  contactId?: string;
  text?: string;
}
