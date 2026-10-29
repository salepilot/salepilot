/**
 * Métricas del dashboard calculadas sobre los pedidos y conversaciones reales del mock, para que el
 * panel muestre lo mismo que ven las otras pantallas (una compra de la tienda sube las ventas al instante).
 */
import type { components } from '@/shared/api';

type Order = components['schemas']['Order'];
type Conversation = components['schemas']['Conversation'];
type Message = components['schemas']['Message'];

export type MetricsRange = '7d' | '30d' | '90d';

const DAY_MS = 86400000;
const DAYS_BY_RANGE: Record<MetricsRange, number> = { '7d': 7, '30d': 30, '90d': 90 };

/** Día calendario en hora de Colombia (YYYY-MM-DD). */
const bogotaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayKey = (value: number | string | Date): string => bogotaDay.format(new Date(value));

/** Una venta cerrada es un pedido pagado (o por cobrar contra entrega) que no se canceló ni se devolvió. */
export const isClosedSale = (order: Order): boolean =>
  (order.paymentStatus === 'paid' || order.paymentStatus === 'pay_on_delivery') &&
  order.orderStatus !== 'cancelled' &&
  order.orderStatus !== 'returned';

export const parseRange = (value: string | null): MetricsRange => (value === '30d' || value === '90d' ? value : '7d');

const change = (current: number, previous: number): number =>
  previous === 0 ? 0 : Math.round(((current - previous) / previous) * 1000) / 10;

const metric = (current: number, previous: number) => ({ current, previous, changePercentage: change(current, previous) });

/** Segundos entre un mensaje del cliente y la siguiente respuesta (bot o persona); promedio por día de la respuesta. */
const responseTimes = (messagesByConversation: Record<string, Message[]>): { day: string; seconds: number }[] =>
  Object.values(messagesByConversation).flatMap((messages) => {
    const ordered = [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const pairs: { day: string; seconds: number }[] = [];
    ordered.forEach((message, position) => {
      if (message.direction !== 'inbound') return;
      const reply = ordered.slice(position + 1).find((candidate) => candidate.direction === 'outbound');
      if (!reply) return;
      pairs.push({ day: dayKey(reply.createdAt), seconds: Math.max(0, Math.round((Date.parse(reply.createdAt) - Date.parse(message.createdAt)) / 1000)) });
    });
    return pairs;
  });

export const buildMetricsSummary = (
  input: { orders: Order[]; conversations: Conversation[]; messages: Record<string, Message[]>; range: MetricsRange; now?: number },
) => {
  const days = DAYS_BY_RANGE[input.range];
  const now = input.now ?? Date.now();
  const series = Array.from({ length: days }, (_, index) => dayKey(now - (days - 1 - index) * DAY_MS));
  const currentStart = series[0] ?? dayKey(now);
  const previousStart = dayKey(now - (2 * days - 1) * DAY_MS);
  const inCurrent = (day: string) => day >= currentStart;
  const inPrevious = (day: string) => day >= previousStart && day < currentStart;

  const sales = input.orders.filter(isClosedSale).map((order) => ({ day: dayKey(order.createdAt), total: order.totalCop }));
  // Una conversación cuenta el día de su primer mensaje; si no tiene mensajes, el de su último movimiento.
  const conversationDays = input.conversations.map((conversation) => {
    const first = (input.messages[conversation.id] ?? []).map((message) => message.createdAt).sort()[0];
    return dayKey(first ?? conversation.lastMessageAt);
  });
  const replies = responseTimes(input.messages);

  const average = (values: number[]) => (values.length === 0 ? 0 : Math.round(values.reduce((total, value) => total + value, 0) / values.length));

  return {
    kpis: {
      totalConversations: metric(conversationDays.filter(inCurrent).length, conversationDays.filter(inPrevious).length),
      closedSales: metric(sales.filter((sale) => inCurrent(sale.day)).length, sales.filter((sale) => inPrevious(sale.day)).length),
      totalRevenueCop: metric(
        sales.filter((sale) => inCurrent(sale.day)).reduce((total, sale) => total + sale.total, 0),
        sales.filter((sale) => inPrevious(sale.day)).reduce((total, sale) => total + sale.total, 0),
      ),
      avgResponseTimeSeconds: metric(
        average(replies.filter((reply) => inCurrent(reply.day)).map((reply) => reply.seconds)),
        average(replies.filter((reply) => inPrevious(reply.day)).map((reply) => reply.seconds)),
      ),
    },
    dailySeries: series.map((date) => {
      const daySales = sales.filter((sale) => sale.day === date);
      return {
        date,
        conversations: conversationDays.filter((day) => day === date).length,
        sales: daySales.length,
        revenueCop: daySales.reduce((total, sale) => total + sale.total, 0),
      };
    }),
  };
};
