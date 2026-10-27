export interface OrderFixture {
  id: string;
  orderNumber: string;
  tenantId: string;
  customerName: string;
  customerEmail: string;
  total: number;
  totalCop: number;
  currency: string;
  status: 'pending_confirmation' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
  orderStatus: 'pending_confirmation' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
  paymentStatus: 'pending' | 'authorized' | 'paid' | 'failed' | 'expired' | 'pay_on_delivery' | 'refunded' | 'partially_refunded';
  items: Array<{ productId: string; title: string; quantity: number; price: number }>;
  createdAt: string;
}

export const ordersFixture: OrderFixture[] = Array.from({ length: 50 }, (_, index) => {
  const id = `ord_${2000 + index}`;
  const statuses: OrderFixture['status'][] = [
    'pending_confirmation',
    'confirmed',
    'preparing',
    'shipped',
    'delivered',
  ];
  const paymentStatuses: OrderFixture['paymentStatus'][] = ['pending', 'paid', 'pay_on_delivery'];

  const status = statuses[index % statuses.length] ?? 'confirmed';
  const paymentStatus = paymentStatuses[index % paymentStatuses.length] ?? 'paid';
  const total = 120000 + (index * 7500) % 500000;

  return {
    id,
    orderNumber: `PED-${String(100000 + index)}`,
    tenantId: index % 2 === 0 ? 'tenant_1' : 'tenant_2',
    customerName: `Cliente Pedido ${index + 1}`,
    customerEmail: `cliente.pedido${index + 1}@ejemplo.co`,
    total,
    totalCop: total,
    currency: 'COP',
    status,
    orderStatus: status,
    paymentStatus,
    items: [
      {
        productId: 'prod_1000',
        title: 'Producto de Ejemplo 1',
        quantity: 2,
        price: total / 2,
      },
    ],
    createdAt: new Date(Date.now() - index * 86400000).toISOString(),
  };
});
