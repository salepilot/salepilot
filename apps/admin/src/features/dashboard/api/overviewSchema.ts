import { z } from 'zod';
import { calendarDateSchema } from '../lib/dateRange';

const count = z.number().int().min(0);

/** Respuesta de `GET /cp/metrics/overview`. Un esquema inválido es un error con `requestId`, nunca datos. */
export const overviewSchema = z.object({
  range: z.object({ from: calendarDateSchema, to: calendarDateSchema }),
  kpis: z.object({
    dailyActiveUsers: count,
    monthlyActiveUsers: count,
    newSignups: count,
    retentionRate: z.number().min(0).max(1),
    activeTenants: count,
    suspendedTenants: count,
    usage: z.object({ messages: count, orders: count }),
  }),
  series: z.array(z.object({ date: calendarDateSchema, activeUsers: count, signups: count, messages: count })),
  health: z.enum(['ok', 'degraded', 'down']),
});
export type Overview = z.infer<typeof overviewSchema>;
export type OverviewPoint = Overview['series'][number];
