import type { Db, Document } from 'mongodb';
import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { CpUserStore } from '../application/ports.js';
import { CP_USER_STATUSES } from '../domain/userTypes.js';
import { TENANT_ROLES, type CpUserRecord, type TenantRole, type UserListQuery } from '../domain/users.js';

/**
 * Personas de los negocios desde el plano de control. Excepción documentada a «todo índice empieza por `tenantId`»: es
 * una lectura global (como `mongoTenantStore`). Nunca lee `passwordHash` ni `identities.subject` hacia afuera: solo
 * decide con ellos si la persona ya completó su alta (estado `invited`).
 *
 * Estado: `invited` = sin contraseña ni identidad vinculada; `suspended` = sin ninguna pertenencia operativa (todas
 * deshabilitadas o de negocios suspendidos); `active` en otro caso.
 */
const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const roleOf = (value: unknown): TenantRole => TENANT_ROLES.find((role) => role === value) ?? 'viewer';
const statusOf = (value: unknown): CpUserRecord['status'] => CP_USER_STATUSES.find((status) => status === value) ?? 'active';

const baseStages = (): Document[] => [
  { $lookup: { from: 'memberships', localField: '_id', foreignField: 'userId', as: 'ms' } },
  { $lookup: { from: 'tenants', localField: 'ms.tenantId', foreignField: '_id', as: 'ts' } },
  {
    $addFields: {
      operative: {
        $filter: {
          input: '$ms',
          as: 'm',
          cond: {
            $and: [
              { $ne: ['$$m.status', 'disabled'] },
              {
                $not: [
                  {
                    $in: [
                      '$$m.tenantId',
                      { $map: { input: { $filter: { input: '$ts', as: 't', cond: { $ne: [{ $ifNull: ['$$t.suspension', null] }, null] } } }, as: 't', in: '$$t._id' } },
                    ],
                  },
                ],
              },
            ],
          },
        },
      },
    },
  },
  {
    $addFields: {
      status: {
        $switch: {
          branches: [
            {
              case: { $and: [{ $eq: [{ $ifNull: ['$passwordHash', null] }, null] }, { $eq: [{ $size: { $ifNull: ['$identities', []] } }, 0] }] },
              then: 'invited',
            },
            { case: { $eq: [{ $size: '$operative' }, 0] }, then: 'suspended' },
          ],
          default: 'active',
        },
      },
    },
  },
];

const toRecord = (doc: Document, visible: readonly string[] | null): CpUserRecord => {
  const names = new Map<string, string>();
  for (const tenant of Array.isArray(doc['ts']) ? doc['ts'] : []) names.set(String(tenant['_id']), String(tenant['name'] ?? ''));
  const memberships = (Array.isArray(doc['ms']) ? doc['ms'] : [])
    .filter((m: Document) => m['status'] !== 'disabled' && (visible === null || visible.includes(String(m['tenantId']))))
    .map((m: Document) => ({ tenantId: String(m['tenantId']), tenantName: names.get(String(m['tenantId'])) ?? '', role: roleOf(m['role']) }));
  const last: unknown = doc['last']?.[0]?.createdAt;
  return {
    id: String(doc['_id']),
    email: String(doc['email'] ?? ''),
    fullName: String(doc['fullName'] ?? ''),
    status: statusOf(doc['status']),
    memberships,
    lastActiveAt: last instanceof Date ? last : null,
  };
};

export const createMongoUserStore = (db: Db): CpUserStore => {
  const users = globalCollection<{ _id: string }>(db, 'users');
  const memberships = globalCollection<{ _id: string; tenantId: string; userId: string; role: string; status?: string }>(db, 'memberships');
  const refresh = globalCollection<{ _id: string; userId: string; revokedAt: Date | null }>(db, 'refresh_tokens');

  return {
    list: async (query: UserListQuery) => {
      const match: Document[] = [];
      if (query.q !== null) {
        const rx = { $regex: escapeRegex(query.q), $options: 'i' };
        match.push({ $or: [{ email: rx }, { fullName: rx }] });
      }
      const scopeIds = query.tenantId !== null ? [query.tenantId] : query.tenantIds;
      const pipeline: Document[] = [
        ...(match.length > 0 ? [{ $match: { $and: match } }] : []),
        ...baseStages(),
        ...(scopeIds === null ? [] : [{ $match: { 'ms.tenantId': { $in: [...scopeIds] } } }]),
        ...(query.tenantId !== null && query.tenantIds !== null && !query.tenantIds.includes(query.tenantId) ? [{ $match: { _id: null } }] : []),
        ...(query.status === null ? [] : [{ $match: { status: query.status } }]),
        {
          $facet: {
            total: [{ $count: 'n' }],
            items: [
              { $sort: { fullName: 1, _id: 1 } },
              { $skip: (query.page - 1) * query.pageSize },
              { $limit: query.pageSize },
              { $lookup: { from: 'refresh_tokens', let: { id: '$_id' }, pipeline: [{ $match: { $expr: { $eq: ['$userId', '$$id'] } } }, { $sort: { createdAt: -1 } }, { $limit: 1 }, { $project: { createdAt: 1 } }], as: 'last' } },
            ],
          },
        },
      ];
      const [result] = await users.aggregate<{ total: Array<{ n: number }>; items: Document[] }>(pipeline).toArray();
      return { items: (result?.items ?? []).map((doc) => toRecord(doc, query.tenantIds)), total: result?.total[0]?.n ?? 0 };
    },

    get: async (id, tenantIds) => {
      const [doc] = await users
        .aggregate<Document>([
          { $match: { _id: id } },
          ...baseStages(),
          { $lookup: { from: 'refresh_tokens', let: { id: '$_id' }, pipeline: [{ $match: { $expr: { $eq: ['$userId', '$$id'] } } }, { $sort: { createdAt: -1 } }, { $limit: 1 }, { $project: { createdAt: 1 } }], as: 'last' } },
        ])
        .toArray();
      return doc ? toRecord(doc, tenantIds) : null;
    },

    membershipRole: async (userId, tenantId) => {
      const doc = await memberships.findOne({ tenantId, userId, status: { $ne: 'disabled' } }, { projection: { role: 1 } });
      return doc ? roleOf(doc['role']) : null;
    },

    countOwners: async (tenantId) => memberships.countDocuments({ tenantId, role: 'owner', status: { $ne: 'disabled' } }),

    setRole: async (userId, tenantId, role) => {
      const result = await memberships.updateOne({ tenantId, userId, status: { $ne: 'disabled' } }, { $set: { role } });
      return result.matchedCount === 1;
    },

    revokeSessions: async (userId, now) => {
      await refresh.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now } });
    },

    markAccessReset: async (userId, now) => {
      const result = await users.updateOne({ _id: userId }, { $set: { accessResetRequestedAt: now } });
      return result.matchedCount === 1;
    },
  };
};
