import type { Db } from 'mongodb';
import type { MetricsSource } from '../application/useCases.js';
import { METRICS_TIMEZONE } from '../domain/summary.js';

const dayOf = (field: string): object => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: METRICS_TIMEZONE } });

/**
 * Modelo de lectura: agrega en la base (nunca trae los documentos) sobre pedidos, conversaciones y mensajes. Los
 * mensajes caducan a los 90 días, así que el tiempo de respuesta de un periodo anterior largo puede quedar incompleto.
 */
export const createMongoMetricsSource = (db: Db): MetricsSource => ({
  daily: async (tenantId, from, to) => {
    const createdAt = { $gte: from, $lte: to };
    const [conversations, sales, replies] = await Promise.all([
      db
        .collection('conversations')
        .aggregate<{ _id: string; count: number }>([
          { $match: { tenantId, createdAt } },
          { $group: { _id: dayOf('$createdAt'), count: { $sum: 1 } } },
        ])
        .toArray(),
      db
        .collection('orders')
        .aggregate<{ _id: string; count: number; revenueCop: number }>([
          // Venta cerrada: pagada (o por cobrar contra entrega) y ni cancelada ni devuelta.
          {
            $match: {
              tenantId,
              createdAt,
              orderStatus: { $nin: ['cancelled', 'returned'] },
              paymentStatus: { $in: ['paid', 'pay_on_delivery', 'partially_refunded'] },
            },
          },
          {
            $group: {
              _id: dayOf('$createdAt'),
              count: { $sum: 1 },
              revenueCop: { $sum: { $subtract: ['$totalCop', { $ifNull: ['$refundedCop', 0] }] } },
            },
          },
        ])
        .toArray(),
      db
        .collection('messages')
        .aggregate<{ _id: string; count: number; totalMs: number }>(
          [
            { $match: { tenantId, createdAt, author: { $in: ['customer', 'bot', 'agent'] } } },
            // Para cada mensaje, la siguiente respuesta (bot o persona) de su conversación.
            {
              $setWindowFields: {
                partitionBy: '$conversationId',
                sortBy: { createdAt: 1 },
                output: {
                  replyAt: {
                    $min: { $cond: [{ $in: ['$author', ['bot', 'agent']] }, '$createdAt', null] },
                    window: { documents: ['current', 'unbounded'] },
                  },
                },
              },
            },
            { $match: { author: 'customer', replyAt: { $ne: null } } },
            {
              $group: {
                _id: dayOf('$replyAt'),
                count: { $sum: 1 },
                totalMs: { $sum: { $max: [0, { $subtract: ['$replyAt', '$createdAt'] }] } },
              },
            },
          ],
          { allowDiskUse: true },
        )
        .toArray(),
    ]);
    return {
      conversations: new Map(conversations.map((row) => [row._id, row.count])),
      sales: new Map(sales.map((row) => [row._id, { count: row.count, revenueCop: row.revenueCop }])),
      replies: new Map(replies.map((row) => [row._id, { count: row.count, totalSeconds: row.totalMs / 1000 }])),
    };
  },
});
