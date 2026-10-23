import type { Order } from '@/shared/api';
import { createMoney, type Money } from '@/shared/api/money';

export interface OrderItemViewModel {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: Money;
  subtotal: Money;
}

export interface OrderViewModel {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail?: string | undefined;
  customerPhone?: string | undefined;
  shippingAddress?: {
    address: string;
    city: string;
    department?: string | undefined;
    country: string;
    postalCode?: string | undefined;
  } | undefined;
  items: OrderItemViewModel[];
  subtotal: Money;
  tax: Money;
  total: Money;
  currency: string;
  orderStatus: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentMethod: 'hosted_redirect' | 'cash_on_delivery' | 'bank_transfer' | 'cash_voucher';
  channel?: 'whatsapp' | 'instagram' | 'web_chat' | 'messenger' | undefined;
  createdAt: Date;
  updatedAt: Date;
}

export const mapOrderDtoToViewModel = (dto: Order): OrderViewModel => {
  const d = dto as any;
  const currency = 'COP';

  const orderStatusMap: Record<string, OrderViewModel['orderStatus']> = {
    pending_confirmation: 'pending',
    confirmed: 'confirmed',
    preparing: 'pending',
    shipped: 'shipped',
    delivered: 'delivered',
    cancelled: 'cancelled',
    returned: 'cancelled',
  };

  const paymentStatusMap: Record<string, OrderViewModel['paymentStatus']> = {
    pending: 'pending',
    authorized: 'pending',
    paid: 'paid',
    failed: 'failed',
    expired: 'failed',
    pay_on_delivery: 'pending',
    refunded: 'refunded',
    partially_refunded: 'refunded',
  };

  const totalCop = dto.totalCop || 0;

  return {
    id: dto.id,
    orderNumber: dto.orderNumber,
    customerName: dto.contactName || d.customerName || 'Cliente',
    customerPhone: dto.contactPhone || d.customerPhone,
    shippingAddress: dto.shippingAddress ? {
      address: dto.shippingAddress.addressLine || 'Dirección',
      city: dto.shippingAddress.city || 'Ciudad',
      department: dto.shippingAddress.department || undefined,
      country: 'Colombia',
    } : undefined,
    items: (d.items || []).map((it: any) => ({
      productId: it.productId || 'unknown',
      productName: it.productName || 'Producto',
      sku: it.sku || 'SKU',
      quantity: it.quantity || 1,
      unitPrice: createMoney(it.unitPriceCop || 0, currency),
      subtotal: createMoney(it.totalPriceCop || 0, currency),
    })),
    subtotal: createMoney(dto.subtotalCop || 0, currency),
    tax: createMoney(dto.taxAmountCop || 0, currency),
    total: createMoney(totalCop, currency),
    currency,
    orderStatus: orderStatusMap[dto.orderStatus] || 'pending',
    paymentStatus: paymentStatusMap[dto.paymentStatus] || 'pending',
    paymentMethod: dto.paymentMethodKind || 'cash_on_delivery',
    createdAt: new Date(dto.createdAt || Date.now()),
    updatedAt: new Date(d.updatedAt || Date.now()),
  };
};
