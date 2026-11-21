import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { Db, Document } from 'mongodb';
import type { CpTenantStore } from '../application/ports.js';
import { CP_TENANTS_POLICY, type CpTenantRecord, type TenantListQuery, type TenantSortField } from '../domain/tenants.js';

/**
 * Lectura y suspensión de negocios desde el plano de control. Excepción documentada a «todo índice empieza por
 * `tenantId`»: es una lectura global y solo devuelve datos del negocio y agregados (cantidades), nunca filas de
 * personas ni de clientes finales. El único dato de una persona es el correo del propietario, que el caso de uso
 * enmascara antes de responder.
 *
 * Estado: `suspended` si el documento del negocio trae `suspension`; si no, `trial` o `active` según su suscripción
 * (misma regla que `tenantStatusOf`, repetida aquí como expresión de Mongo para poder filtrar y ordenar en el servidor).
 */
const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Rango del estado para ordenar: activo, prueba, suspendido. */
const STATUS_EXPRESSION: Document = {
  $switch: {
    branches: [
      { case: { $ne: [{ $ifNull: ['$suspension', null] }, null] }, then: 'suspended' },
      { case: { $in: ['$subscriptionStatus', ['trialing', 'trial_expired', null]] }, then: 'trial' },
    ],
    default: 'active',
  },
};

const SORT_FIELD: Readonly<Record<TenantSortField, string>> = {
  name: 'nameKey',
  createdAt: 'createdAt',
  usersCount: 'usersCount',
  status: 'statusRank',
};

const OPEN_ORDER_STATUSES: readonly string[] = CP_TENANTS_POLICY.openOrderStatuses;

const baseStages = (): Document[] => [
  {
    $lookup: {
      from: 'subscriptions',
      localField: '_id',
      foreignField: 'tenantId',
      as: 'sub',
    },
  },
  { $addFields: { subscriptionStatus: { $ifNull: [{ $first: '$sub.status' }, null] }, planId: { $first: '$sub.planId' } } },
  { $addFields: { status: STATUS_EXPRESSION } },
  { $addFields: { statusRank: { $switch: { branches: [{ case: { $eq: ['$status', 'active'] }, then: 0 }, { case: { $eq: ['$status', 'trial'] }, then: 1 }], default: 2 } } } },
  { $addFields: { nameKey: { $toLower: { $ifNull: ['$name', ''] } } } },
  {
    $lookup: {
      from: 'memberships',
      let: { id: '$_id' },
      pipeline: [{ $match: { $expr: { $eq: ['$tenantId', '$$id'] }, status: { $ne: 'disabled' } } }, { $count: 'n' }],
      as: 'members',
    },
  },
  { $addFields: { usersCount: { $ifNull: [{ $first: '$members.n' }, 0] } } },
];

/** Datos que solo hacen falta de la página que se muestra (no de todos los negocios). */
const detailStages = (): Document[] => [
  { $lookup: { from: 'store_settings', localField: '_id', foreignField: 'tenantId', as: 'store' } },
  {
    $lookup: {
      from: 'orders',
      let: { id: '$_id' },
      pipeline: [
        { $match: { $expr: { $eq: ['$tenantId', '$$id'] }, orderStatus: { $in: OPEN_ORDER_STATUSES } } },
        { $count: 'n' },
      ],
      as: 'openOrders',
    },
  },
  {
    $lookup: {
      from: 'memberships',
      let: { id: '$_id' },
      pipeline: [
        { $match: { $expr: { $eq: ['$tenantId', '$$id'] }, role: 'owner', status: { $ne: 'disabled' } } },
        { $sort: { createdAt: 1 } },
        { $limit: 1 },
        { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
        { $project: { email: { $first: '$user.email' } } },
      ],
      as: 'owner',
    },
  },
];

const toRecord = (doc: Document): CpTenantRecord => {
  const suspension: Document | null = doc['suspension'] ?? null;
  const planId = typeof doc['planId'] === 'string' ? doc['planId'] : 'plan_free';
  return {
    id: String(doc['_id']),
    name: String(doc['name'] ?? ''),
    slug: String(doc['store']?.[0]?.slug ?? ''),
    subscriptionStatus: typeof doc['subscriptionStatus'] === 'string' ? doc['subscriptionStatus'] : null,
    plan: planId.replace(/^plan_/, ''),
    usersCount: Number(doc['usersCount'] ?? 0),
    openOrdersCount: Number(doc['openOrders']?.[0]?.n ?? 0),
    ownerEmail: typeof doc['owner']?.[0]?.email === 'string' ? doc['owner'][0].email : null,
    suspension: suspension
      ? {
          at: new Date(suspension['at']),
          reason: String(suspension['reason']),
          byAccountId: String(suspension['byAccountId']),
          byRole: suspension['byRole'],
        }
      : null,
    createdAt: new Date(doc['createdAt'] ?? 0),
  };
};

export const createMongoTenantStore = (db: Db): CpTenantStore => {
  const tenants = globalCollection<{ _id: string; suspension?: Document | null }>(db, 'tenants');

  return {
    list: async (query: TenantListQuery) => {
      const match: Document = {};
      if (query.tenantIds !== null) {
        match['_id'] = { $in: [...query.tenantIds] };
      }
      const search: Document[] = [];
      if (query.q !== null) {
        search.push({ $match: { $or: [{ name: { $regex: escapeRegex(query.q), $options: 'i' } }, { 'store.slug': { $regex: escapeRegex(query.q), $options: 'i' } }] } });
      }
      const pipeline: Document[] = [
        { $match: match },
        ...baseStages(),
        ...(query.status === null ? [] : [{ $match: { status: query.status } }]),
        // El slug vive en la configuración de la tienda: se busca por él también.
        ...(query.q === null ? [] : [{ $lookup: { from: 'store_settings', localField: '_id', foreignField: 'tenantId', as: 'store' } }]),
        ...search,
        {
          $facet: {
            total: [{ $count: 'n' }],
            items: [
              // `_id` desempata para que el orden sea estable entre páginas.
              { $sort: { [SORT_FIELD[query.sort]]: query.dir === 'asc' ? 1 : -1, _id: 1 } },
              { $skip: (query.page - 1) * query.pageSize },
              { $limit: query.pageSize },
              ...detailStages(),
            ],
          },
        },
      ];
      const [result] = await tenants.aggregate<{ total: Array<{ n: number }>; items: Document[] }>(pipeline).toArray();
      return { items: (result?.items ?? []).map(toRecord), total: result?.total[0]?.n ?? 0 };
    },

    get: async (id) => {
      const [doc] = await tenants
        .aggregate<Document>([{ $match: { _id: id } }, ...baseStages(), ...detailStages()])
        .toArray();
      return doc ? toRecord(doc) : null;
    },

    suspend: async (id, suspension) => {
      // Atómico: solo pasa si seguía sin suspensión. Dos personas a la vez: una gana, la otra recibe `conflict`.
      const result = await tenants.updateOne(
        { _id: id, $or: [{ suspension: { $exists: false } }, { suspension: null }] },
        { $set: { suspension } },
      );
      if (result.matchedCount === 1) {
        return 'ok';
      }
      return (await tenants.countDocuments({ _id: id })) === 1 ? 'conflict' : 'not_found';
    },

    activate: async (id) => {
      const result = await tenants.updateOne({ _id: id, suspension: { $ne: null, $exists: true } }, { $set: { suspension: null } });
      if (result.matchedCount === 1) {
        return 'ok';
      }
      return (await tenants.countDocuments({ _id: id })) === 1 ? 'conflict' : 'not_found';
    },

    revokeSessions: async (tenantId, now) => {
      // Cierra todas las sesiones del negocio. No borra nada: solo marca los refresh como revocados.
      await globalCollection(db, 'refresh_tokens').updateMany({ tenantId, revokedAt: null }, { $set: { revokedAt: now } });
    },
  };
};
