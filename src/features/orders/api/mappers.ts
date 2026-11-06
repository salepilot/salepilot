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
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  /** Conversación de origen; ausente si el pedido llegó directo desde la tienda. */
  conversationId?: string | undefined;
  trackingNumber?: string | undefined;
  carrier?: string | undefined;
  createdAt: Date;
  paidAt?: Date | undefined;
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
  orderStatus: dto.orderStatus,
  paymentStatus: dto.paymentStatus,
  paymentMethod: dto.paymentMethodKind,
  conversationId: dto.conversationId ?? undefined,
  trackingNumber: dto.trackingNumber ?? undefined,
  carrier: dto.carrier ?? undefined,
  createdAt: new Date(dto.createdAt),
  paidAt: dto.paidAt ? new Date(dto.paidAt) : undefined,
  termsAcceptedAt: dto.termsAcceptedAt ? new Date(dto.termsAcceptedAt) : undefined,
  dataProcessingAcceptedAt: dto.dataProcessingAcceptedAt ? new Date(dto.dataProcessingAcceptedAt) : undefined,
  policiesVersion: dto.policiesVersion ?? undefined,
});
