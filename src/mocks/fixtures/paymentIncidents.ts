import type { components } from '@/shared/api';
import { ordersFixture } from './orders';

type PaymentIncident = components['schemas']['PaymentIncident'];

const HOUR_MS = 3_600_000;

/** Pedidos pagados en línea para colgarles los incidentes de ejemplo (si faltan, se reutilizan los primeros). */
const hostedPaid = ordersFixture.filter((order) => order.paymentMethodKind === 'hosted_redirect' && order.paymentStatus === 'paid' && order.orderStatus !== 'cancelled');
const pick = (index: number) => hostedPaid[index % Math.max(hostedPaid.length, 1)] ?? ordersFixture[index % ordersFixture.length] ?? ordersFixture[0];
const cancelledHosted = ordersFixture.find((order) => order.orderStatus === 'cancelled' && order.paymentMethodKind === 'hosted_redirect') ?? pick(0);

const incident = (
  index: number,
  order: NonNullable<ReturnType<typeof pick>>,
  kind: PaymentIncident['kind'],
  status: PaymentIncident['status'],
): PaymentIncident => ({
  id: `pin_${1000 + index}`,
  orderId: order.id,
  orderNumber: order.orderNumber,
  kind,
  status,
  reference: `${order.orderNumber}-${(0xa1b2c3d4 + index * 7919).toString(16)}`,
  transactionId: `11004-17000000${index}-${40000 + index}`,
  createdAt: new Date(Date.now() - (index + 1) * 5 * HOUR_MS).toISOString(),
  resolvedAt: status === 'resolved' ? new Date(Date.now() - index * HOUR_MS).toISOString() : null,
});

/** Incidentes de ejemplo: uno por tipo y estado, para ver todas las variantes de la pantalla. Sin datos personales. */
export const createPaymentIncidentsFixture = (): PaymentIncident[] => {
  const first = pick(0);
  const second = pick(1);
  const third = pick(2);
  const fourth = pick(3);
  if (!first || !second || !third || !fourth || !cancelledHosted) return [];
  return [
    incident(0, cancelledHosted, 'paid_on_cancelled', 'open'),
    incident(1, first, 'duplicate_payment', 'open'),
    incident(2, second, 'amount_mismatch', 'open'),
    incident(3, third, 'duplicate_payment', 'refund_requested'),
    incident(4, fourth, 'unconfirmed', 'resolved'),
  ];
};
