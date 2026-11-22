import type { Order } from '@/shared/api';
import { createMoney, type Money } from '@/shared/api/money';
import { ORDER_CURRENCY, type OrderStatus, type PaymentMethod, type PaymentStatus } from './orders.constants';

export interface OrderItemViewModel {
  id: string;
  name: string;
  quantity: number;
  unitPrice: Money;
  subtotal: Money;
}

export interface ShipmentViewModel {
  integrationId: string;
  carrier: NonNullable<Order['shipment']>['carrier'];
  trackingNumber: string;
  /** Enlace de seguimiento de la transportadora (https); ausente si no lo informó. */
  trackingUrl?: string | undefined;
  status: NonNullable<Order['shipment']>['status'];
  createdAt: Date;
}

export interface InvoiceViewModel {
  integrationId: string;
  provider: NonNullable<Order['invoice']>['provider'];
  /** Número asignado por el proveedor; ausente mientras está pendiente o si fue rechazada. */
  number?: string | undefined;
  status: NonNullable<Order['invoice']>['status'];
  documentUrl?: string | undefined;
  rejectionReason?: string | undefined;
  createdAt: Date;
}

export interface OrderViewModel {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: {
    address: string;
    city: string;
    department: string;
    notes?: string | undefined;
  };
  items: OrderItemViewModel[];
  subtotal: Money;
  shipping: Money;
  tax: Money;
  total: Money;
  /** Descuento de cupón en pesos (0.5.0); ausente u 0 sin cupón. `total` ya lo descuenta. */
  discountCop?: number | undefined;
  couponCode?: string | undefined;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  /** Conversación de origen; ausente si el pedido llegó directo desde la tienda. */
  conversationId?: string | undefined;
  trackingNumber?: string | undefined;
  carrier?: string | undefined;
  shipment?: ShipmentViewModel | undefined;
  invoice?: InvoiceViewModel | undefined;
  createdAt: Date;
  paidAt?: Date | undefined;
  /** Pesos ya devueltos y confirmados; ausente u 0 si ninguno. */
  refundedCop?: number | undefined;
  /** Hay dinero por devolver sin resolver (se pagó cancelado o se cobró dos veces); solo llega en el detalle del panel. */
  paymentAlert?: 'paid_on_cancelled' | 'duplicate_payment' | undefined;
  /** Evidencia de aceptación de políticas en el checkout; ausente en pedidos anteriores. */
  termsAcceptedAt?: Date | undefined;
  dataProcessingAcceptedAt?: Date | undefined;
  policiesVersion?: number | undefined;
}

/** Refleja el contrato tal cual: no se rellenan datos que el servidor no envió. */
export const mapOrderDtoToViewModel = (dto: Order): OrderViewModel => ({
  id: dto.id,
  orderNumber: dto.orderNumber,
  customerName: dto.contactName,
  customerPhone: dto.contactPhone,
  shippingAddress: {
    address: dto.shippingAddress.addressLine,
    city: dto.shippingAddress.city,
    department: dto.shippingAddress.department,
    notes: dto.shippingAddress.notes ?? undefined,
  },
  items: dto.items.map((item) => ({
    id: item.id,
    name: item.name,
    quantity: item.quantity,
    unitPrice: createMoney(item.unitPriceCop, ORDER_CURRENCY),
    subtotal: createMoney(item.totalPriceCop, ORDER_CURRENCY),
  })),
  subtotal: createMoney(dto.subtotalCop, ORDER_CURRENCY),
  shipping: createMoney(dto.shippingCostCop, ORDER_CURRENCY),
  tax: createMoney(dto.taxAmountCop, ORDER_CURRENCY),
  total: createMoney(dto.totalCop, ORDER_CURRENCY),
  discountCop: dto.discountCop ?? undefined,
  couponCode: dto.couponCode ?? undefined,
  orderStatus: dto.orderStatus,
  paymentStatus: dto.paymentStatus,
  paymentMethod: dto.paymentMethodKind,
  conversationId: dto.conversationId ?? undefined,
  trackingNumber: dto.trackingNumber ?? undefined,
  carrier: dto.carrier ?? undefined,
  shipment: dto.shipment
    ? {
        integrationId: dto.shipment.integrationId,
        carrier: dto.shipment.carrier,
        trackingNumber: dto.shipment.trackingNumber,
        trackingUrl: dto.shipment.trackingUrl ?? undefined,
        status: dto.shipment.status,
        createdAt: new Date(dto.shipment.createdAt),
      }
    : undefined,
  invoice: dto.invoice
    ? {
        integrationId: dto.invoice.integrationId,
        provider: dto.invoice.provider,
        number: dto.invoice.number ?? undefined,
        status: dto.invoice.status,
        documentUrl: dto.invoice.documentUrl ?? undefined,
        rejectionReason: dto.invoice.rejectionReason ?? undefined,
        createdAt: new Date(dto.invoice.createdAt),
      }
    : undefined,
  createdAt: new Date(dto.createdAt),
  paidAt: dto.paidAt ? new Date(dto.paidAt) : undefined,
  refundedCop: dto.refundedCop ?? 0,
  paymentAlert: dto.paymentAlert ?? undefined,
  termsAcceptedAt: dto.termsAcceptedAt ? new Date(dto.termsAcceptedAt) : undefined,
  dataProcessingAcceptedAt: dto.dataProcessingAcceptedAt ? new Date(dto.dataProcessingAcceptedAt) : undefined,
  policiesVersion: dto.policiesVersion ?? undefined,
});
