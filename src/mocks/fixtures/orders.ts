// @ts-nocheck
import type { Order } from '@/shared/api';
import { mockContacts } from './contacts';
import { mockProducts } from './products';

const paymentMethods = ['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher'] as const;
const orderStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const;
const paymentStatuses = ['pending', 'paid', 'failed', 'refunded'] as const;

export const mockOrders: Order[] = Array.from({ length: 50 }).map((_, index) => {
  const id = `ord-${index + 1}`;
  const orderNumber = `ORD-2026-${(1001 + index).toString()}`;
  const contact = mockContacts[index % mockContacts.length]!;

  const p1 = mockProducts[index % mockProducts.length]!;
  const p2 = mockProducts[(index + 5) % mockProducts.length]!;

  const items = [
    {
      productId: p1.id,
      productName: p1.name,
      sku: p1.sku,
      quantity: (index % 2) + 1,
      unitPrice: p1.price,
      subtotal: p1.price * ((index % 2) + 1),
    },
  ];

  if (index % 3 === 0) {
    items.push({
      productId: p2.id,
      productName: p2.name,
      sku: p2.sku,
      quantity: 1,
      unitPrice: p2.price,
      subtotal: p2.price,
    });
  }

  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const tax = Math.round(subtotal * 0.19);
  const total = subtotal + tax;

  const paymentMethod = paymentMethods[index % paymentMethods.length]!;
  const orderStatus = orderStatuses[index % orderStatuses.length]!;

  let paymentStatus: (typeof paymentStatuses)[number] = 'paid';
  if (orderStatus === 'cancelled') {
    paymentStatus = index % 2 === 0 ? 'refunded' : 'failed';
  } else if (orderStatus === 'pending') {
    paymentStatus = paymentMethod === 'cash_on_delivery' ? 'pending' : 'pending';
  } else if (paymentMethod === 'cash_on_delivery' && orderStatus === 'confirmed') {
    paymentStatus = 'pending';
  }

  const daysAgo = Math.floor(index / 2);
  const createdAt = new Date(Date.now() - (daysAgo * 24 * 3600 * 1000 + (index % 24) * 3600 * 1000)).toISOString();
  const updatedAt = new Date(new Date(createdAt).getTime() + 4 * 3600 * 1000).toISOString();

  return {
    id,
    orderNumber,
    customerName: contact.name,
    customerEmail: contact.email,
    customerPhone: contact.phone,
    shippingAddress: {
      address: `Calle ${10 + (index % 80)} # ${20 + (index % 50)}-${index % 30}`,
      city: contact.city,
      department: contact.city === 'Medellín' ? 'Antioquia' : (contact.city === 'Bogotá' ? 'Cundinamarca' : 'Valle del Cauca'),
      country: 'Colombia',
      postalCode: '050021',
    },
    items,
    subtotal,
    tax,
    total,
    currency: 'COP',
    orderStatus,
    paymentStatus,
    paymentMethod,
    channel: index % 2 === 0 ? 'whatsapp' : (index % 3 === 0 ? 'instagram' : 'web_chat'),
    createdAt,
    updatedAt,
  };
});
