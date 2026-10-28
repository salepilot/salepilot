import type { components } from '@/shared/api';

/** Pedidos del panel tal como los define el contrato (api/openapi.yaml: Order). Importes en pesos COP. */
export type OrderFixture = components['schemas']['Order'];

const STATUSES: OrderFixture['orderStatus'][] = ['pending_confirmation', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_BY_STATUS: Record<OrderFixture['orderStatus'], OrderFixture['paymentStatus']> = {
  pending_confirmation: 'pending',
  confirmed: 'paid',
  preparing: 'paid',
  shipped: 'paid',
  delivered: 'paid',
  cancelled: 'refunded',
  returned: 'refunded',
};
const METHODS: OrderFixture['paymentMethodKind'][] = ['hosted_redirect', 'cash_on_delivery', 'bank_transfer'];
const IVA_RATE = 1.19;

export const ordersFixture: OrderFixture[] = Array.from({ length: 50 }, (_, index) => {
  const orderStatus = STATUSES[index % STATUSES.length] ?? 'confirmed';
  const method = METHODS[index % METHODS.length] ?? 'hosted_redirect';
  const paymentStatus: OrderFixture['paymentStatus'] =
    method === 'cash_on_delivery' && orderStatus !== 'delivered' && orderStatus !== 'cancelled'
      ? 'pay_on_delivery'
      : PAYMENT_BY_STATUS[orderStatus];
  const quantity = 1 + (index % 3);
  const unitPriceCop = 45000 + ((index * 3500) % 250000);
  const itemsTotal = unitPriceCop * quantity;
  const shippingCostCop = 12000;
  const totalCop = itemsTotal + shippingCostCop;
  const taxAmountCop = Math.round(itemsTotal - itemsTotal / IVA_RATE);
  const createdAt = new Date(Date.now() - index * 86400000).toISOString();
  const shipped = orderStatus === 'shipped' || orderStatus === 'delivered';

  return {
    id: `ord_${2000 + index}`,
    orderNumber: `PED-${String(100000 + index)}`,
    contactId: `con_${3000 + index}`,
    contactName: `Cliente Pedido ${index + 1}`,
    contactPhone: `+57300${String(1000000 + index * 137).slice(0, 7)}`,
    orderStatus,
    paymentStatus,
    items: [
      {
        id: `prod_${1000 + index}`,
        name: `Producto de Ejemplo ${index + 1}`,
        quantity,
        unitPriceCop,
        totalPriceCop: itemsTotal,
      },
    ],
    subtotalCop: itemsTotal - taxAmountCop,
    taxAmountCop,
    shippingCostCop,
    totalCop,
    shippingAddress: {
      addressLine: `Calle ${10 + index} # ${5 + (index % 40)}-${10 + (index % 80)}`,
      city: 'Medellín',
      department: 'Antioquia',
      notes: null,
    },
    paymentMethodKind: method,
    trackingNumber: shipped ? `TCK-${700000 + index}` : null,
    carrier: shipped ? 'Servientrega' : null,
    createdAt,
    paidAt: paymentStatus === 'paid' ? createdAt : null,
  };
});
