import { roundMoney } from '@/shared/commerce/money';
import type { components } from '@/shared/api';
import { CONTACT_COUNT, contactIdAt, contactNameAt, contactPhoneAt } from './contactIdentity';
import { productsFixture } from './products';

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
/** Pedido cancelado que se pagó en línea con un enlace aún vigente: respalda el incidente «Pagado tras cancelar» (B13). */
const PAID_AFTER_CANCEL_INDEX = 5;

/** Pedidos sobre productos reales del catálogo (activos y con inventario). */
const SELLABLE = productsFixture.filter((product) => product.status === 'active' && product.stock > 0);

export const ordersFixture: OrderFixture[] = Array.from({ length: 50 }, (_, index) => {
  const orderStatus = STATUSES[index % STATUSES.length] ?? 'confirmed';
  const isPaidAfterCancel = index === PAID_AFTER_CANCEL_INDEX;
  const method = isPaidAfterCancel ? 'hosted_redirect' : (METHODS[index % METHODS.length] ?? 'hosted_redirect');
  const paymentStatus: OrderFixture['paymentStatus'] = isPaidAfterCancel
    ? 'paid'
    : method === 'cash_on_delivery' && orderStatus !== 'delivered' && orderStatus !== 'cancelled'
      ? 'pay_on_delivery'
      : PAYMENT_BY_STATUS[orderStatus];
  const quantity = 1 + (index % 3);
  const product = SELLABLE[index % SELLABLE.length] ?? productsFixture[0];
  const unitPriceCop = product?.priceCop ?? 0;
  const contactIndex = index % CONTACT_COUNT;
  const itemsTotal = unitPriceCop * quantity;
  const shippingCostCop = 12000;
  const totalCop = itemsTotal + shippingCostCop;
  const taxAmountCop = roundMoney(itemsTotal - itemsTotal / IVA_RATE);
  const createdAt = new Date(Date.now() - index * 86400000).toISOString();
  const shipped = orderStatus === 'shipped' || orderStatus === 'delivered';

  return {
    id: `ord_${2000 + index}`,
    orderNumber: `PED-${String(100000 + index)}`,
    contactId: contactIdAt(contactIndex),
    // Uno de cada tres pedidos llegó directo desde la tienda, sin conversación.
    // La primera conversación de cada contacto es `conv_1000 + índice` (60 conversaciones, 40 contactos).
    conversationId: index % 3 === 0 ? null : `conv_${1000 + contactIndex}`,
    contactName: contactNameAt(contactIndex),
    contactPhone: contactPhoneAt(contactIndex),
    orderStatus,
    paymentStatus,
    items: [
      {
        id: product?.id ?? 'prod_1000',
        name: product?.name ?? 'Producto',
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
