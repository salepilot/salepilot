import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { Db, Document } from 'mongodb';
import type { CpHealthProbe, CpMetricsStore } from '../application/ports.js';
import {
  CP_METRICS_POLICY,
  tenantStatusOf,
  type CpHealth,
  type DailyCount,
  type MetricsFilter,
  type TimeWindow,
} from '../domain/metrics.js';

/**
 * Agregados del dashboard sobre las colecciones de los negocios. Excepción documentada a «todo índice empieza por
 * `tenantId`»: es una lectura global del plano de control; solo cuenta, nunca devuelve filas de personas.
 *
 * Fuentes: actividad = `refresh_tokens.createdAt` (cada inicio o renovación de sesión), altas = `users.createdAt`
 * (con filtro de negocio, `memberships.createdAt`), mensajes = `messages.createdAt`, pedidos = `orders.createdAt`.
 */
const DAY_FORMAT = '%Y-%m-%d';

const dayExpression = {
  $dateToString: { date: '$createdAt', format: DAY_FORMAT, timezone: CP_METRICS_POLICY.timeZone },
} as const;

/** El negocio está suspendido si su documento trae una suspensión explícita (decisión de la fase 5). */
const isSuspended = (doc: Document): boolean => doc['suspension'] !== undefined && doc['suspension'] !== null;

export const createMongoMetricsStore = (db: Db): CpMetricsStore => {
  /** Ids de negocio que cumplen el filtro; `null` si no hay restricción. */
  const tenantIdsOf = async (filter: MetricsFilter): Promise<string[] | null> => {
    if (filter.tenantId === null && filter.status === null) {
      return null;
    }
    if (filter.status === null) {
      return filter.tenantId === null ? null : [filter.tenantId];
    }
    const statuses = new Map<string, string>();
    const subscriptions = globalCollection(db, 'subscriptions').find({}, { projection: { tenantId: 1, status: 1 } });
    for await (const doc of subscriptions) {
      statuses.set(String(doc['tenantId']), String(doc['status']));
    }
    const ids: string[] = [];
    const tenants = globalCollection<{ _id: string }>(db, 'tenants').find(
      filter.tenantId === null ? {} : { _id: filter.tenantId },
      { projection: { _id: 1, suspension: 1 } },
    );
    for await (const doc of tenants) {
      const id = String(doc['_id']);
      if (tenantStatusOf(isSuspended(doc), statuses.get(id) ?? null) === filter.status) {
        ids.push(id);
      }
    }
    return ids;
  };

  const inWindow = (window: TimeWindow, tenantIds: string[] | null): Document => ({
    createdAt: { $gte: window.start, $lt: window.end },
    ...(tenantIds === null ? {} : { tenantId: { $in: tenantIds } }),
  });

  const countsByDay = async (collection: string, match: Document, distinctField: string | null): Promise<DailyCount[]> => {
    const pipeline: Document[] = [{ $match: match }];
    if (distinctField === null) {
      pipeline.push({ $group: { _id: dayExpression, count: { $sum: 1 } } });
    } else {
      pipeline.push(
        { $group: { _id: { day: dayExpression, key: `$${distinctField}` } } },
        { $group: { _id: '$_id.day', count: { $sum: 1 } } },
      );
    }
    const rows = await globalCollection(db, collection).aggregate<{ _id: string; count: number }>(pipeline).toArray();
    return rows.map((row) => ({ date: row._id, count: row.count }));
  };

  const distinctUsers = async (window: TimeWindow, tenantIds: string[] | null): Promise<string[]> => {
    const values = await globalCollection(db, 'refresh_tokens').distinct('userId', inWindow(window, tenantIds));
    return values.map(String);
  };

  return {
    activeUsersByDay: async (window, filter) =>
      countsByDay('refresh_tokens', inWindow(window, await tenantIdsOf(filter)), 'userId'),

    distinctActiveUsers: async (window, filter) => (await distinctUsers(window, await tenantIdsOf(filter))).length,

    retainedUsers: async (base, later, filter) => {
      const tenantIds = await tenantIdsOf(filter);
      const baseUsers = await distinctUsers(base, tenantIds);
      if (baseUsers.length === 0) {
        return { base: 0, retained: 0 };
      }
      const retained = await globalCollection(db, 'refresh_tokens')
        .distinct('userId', { ...inWindow(later, tenantIds), userId: { $in: baseUsers } });
      return { base: baseUsers.length, retained: retained.length };
    },

    signupsByDay: async (window, filter) => {
      const tenantIds = await tenantIdsOf(filter);
      return tenantIds === null
        ? countsByDay('users', { createdAt: { $gte: window.start, $lt: window.end } }, null)
        : countsByDay('memberships', inWindow(window, tenantIds), 'userId');
    },

    messagesByDay: async (window, filter) => countsByDay('messages', inWindow(window, await tenantIdsOf(filter)), null),

    ordersCount: async (window, filter) => globalCollection(db, 'orders').countDocuments(inWindow(window, await tenantIdsOf(filter))),

    tenantCounts: async (filter) => {
      const statuses = new Map<string, string>();
      const subscriptions = globalCollection(db, 'subscriptions').find({}, { projection: { tenantId: 1, status: 1 } });
      for await (const doc of subscriptions) {
        statuses.set(String(doc['tenantId']), String(doc['status']));
      }
      const counts = { active: 0, trial: 0, suspended: 0 };
      const tenants = globalCollection<{ _id: string }>(db, 'tenants').find(
        filter.tenantId === null ? {} : { _id: filter.tenantId },
        { projection: { _id: 1, suspension: 1 } },
      );
      for await (const doc of tenants) {
        const status = tenantStatusOf(isSuspended(doc), statuses.get(String(doc['_id'])) ?? null);
        if (filter.status === null || filter.status === status) {
          counts[status] += 1;
        }
      }
      return counts;
    },
  };
};

/** `ok` si la base responde y `down` si no; `degraded` queda para dependencias parciales (colas, proveedores) cuando existan. */
export const createMongoHealthProbe = (ping: () => Promise<boolean>): CpHealthProbe => ({
  check: async (): Promise<CpHealth> => ((await ping()) ? 'ok' : 'down'),
});

