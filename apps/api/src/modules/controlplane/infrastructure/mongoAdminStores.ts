import { MongoServerError, type Db, type Document } from 'mongodb';
import type {
  CpBannerStore,
  CpDesignStore,
  CpFlagStore,
  CpHandoffStore,
  CpHealthChecks,
  CpImpersonationStore,
  CpPricingStore,
  CpPromotionStore,
  CpSandboxStore,
  CpUserStore,
} from '../application/ports.js';
import type { BannerRecord, PricingConfig, PromotionRecord } from '../domain/commercial.js';
import type { DesignDraftRecord, DesignVersionRecord } from '../domain/design.js';
import type { FlagRecord } from '../domain/flags.js';
import type { ImpersonationRecord } from '../domain/impersonation.js';
import { DEFAULT_SCENARIOS } from '../domain/sandbox.js';
import type { CpUserMembership, CpUserRecord, TenantRole } from '../domain/users.js';

const DUPLICATE_KEY = 11000;

/** Documento de una colección con `_id` de texto (los ids del sistema son cadenas, no ObjectId). */
interface StringIdDoc extends Document {
  _id: string;
}

const isDuplicate = (error: unknown): boolean => error instanceof MongoServerError && error.code === DUPLICATE_KEY;

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Índices de las colecciones `cp_*` nuevas. Excepción documentada a «todo índice empieza por `tenantId`»: son globales. */
export const ensureControlPlaneAdminIndexes = async (db: Db): Promise<void> => {
  const impersonations = db.collection('cp_impersonations');
  await impersonations.createIndex({ 'actor.accountId': 1, endedAt: 1, expiresAt: -1 });
  // La suplantación es parte de la evidencia (el Audit Log la referencia por id): se conserva 400 días.
  await impersonations.createIndex({ startedAt: 1 }, { expireAfterSeconds: 400 * 86_400 });
  await db.collection('cp_design_versions').createIndex({ publishedAt: -1 });
  // Los códigos de traspaso valen 60 s: Mongo los borra una hora después de vencer.
  await db.collection('cp_promotions').createIndex({ updatedAt: -1 });
  await db.collection('cp_banners').createIndex({ updatedAt: -1 });
  await db.collection('cp_impersonation_codes').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
};

/* ───────────────────────────── Usuarios ───────────────────────────── */

const toMembership = (doc: Document): CpUserMembership => ({
  tenantId: String(doc['tenantId']),
  tenantName: String(doc['tenant']?.[0]?.name ?? ''),
  role: doc['role'],
  disabled: doc['status'] === 'disabled',
});

const toUser = (doc: Document): CpUserRecord => ({
  id: String(doc['_id']),
  email: String(doc['email'] ?? ''),
  fullName: String(doc['fullName'] ?? ''),
  memberships: Array.isArray(doc['ms']) ? doc['ms'].map(toMembership) : [],
  lastActiveAt: doc['lastActive']?.[0]?.at instanceof Date ? doc['lastActive'][0].at : null,
});

/**
 * Personas desde el plano de control. Lectura global de `users`, `memberships` y `tenants` (excepción documentada al índice
 * por `tenantId`): una cuenta limitada a negocios solo ve las pertenencias que su alcance cubre. No lee contraseñas, tokens
 * ni identidades externas; el correo lo enmascara el caso de uso.
 */
export const createMongoUserStore = (db: Db): CpUserStore => {
  const users = db.collection<StringIdDoc>('users');
  const memberships = db.collection<StringIdDoc>('memberships');

  const membershipStages = (tenantIds: readonly string[] | null): Document[] => [
    {
      $lookup: {
        from: 'memberships',
        let: { id: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$userId', '$$id'] }, ...(tenantIds === null ? {} : { tenantId: { $in: [...tenantIds] } }) } },
          { $lookup: { from: 'tenants', localField: 'tenantId', foreignField: '_id', as: 'tenant' } },
          { $sort: { createdAt: 1 } },
        ],
        as: 'ms',
      },
    },
  ];

  const detailStages = (): Document[] => [
    {
      $lookup: {
        from: 'refresh_tokens',
        let: { id: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$userId', '$$id'] } } },
          { $sort: { createdAt: -1 } },
          { $limit: 1 },
          { $project: { at: '$createdAt' } },
        ],
        as: 'lastActive',
      },
    },
  ];

  return {
    list: async (query) => {
      const search: Document = {};
      if (query.q !== null) {
        const pattern = { $regex: escapeRegex(query.q), $options: 'i' };
        search['$or'] = [{ fullName: pattern }, { email: pattern }];
      }
      const pipeline: Document[] = [
        { $match: search },
        ...membershipStages(query.tenantIds),
        ...(query.tenantId === null ? [] : [{ $match: { 'ms.tenantId': query.tenantId } }]),
        // Una cuenta limitada a negocios solo ve a quienes pertenecen a alguno de los suyos.
        ...(query.tenantIds === null ? [] : [{ $match: { 'ms.0': { $exists: true } } }]),
        {
          $addFields: {
            status: {
              $switch: {
                branches: [
                  { case: { $eq: [{ $size: '$ms' }, 0] }, then: 'invited' },
                  {
                    case: { $allElementsTrue: [{ $map: { input: '$ms', as: 'm', in: { $eq: ['$$m.status', 'disabled'] } } }] },
                    then: 'suspended',
                  },
                ],
                default: 'active',
              },
            },
          },
        },
        ...(query.status === null ? [] : [{ $match: { status: query.status } }]),
        {
          $facet: {
            total: [{ $count: 'n' }],
            items: [
              { $sort: { fullName: 1, _id: 1 } },
              { $skip: (query.page - 1) * query.pageSize },
              { $limit: query.pageSize },
              ...detailStages(),
            ],
          },
        },
      ];
      const [result] = await users.aggregate<{ total: Array<{ n: number }>; items: Document[] }>(pipeline).toArray();
      return { items: (result?.items ?? []).map(toUser), total: result?.total[0]?.n ?? 0 };
    },

    get: async (userId) => {
      const [doc] = await users
        .aggregate<Document>([{ $match: { _id: userId } }, ...membershipStages(null), ...detailStages()])
        .toArray();
      return doc ? toUser(doc) : null;
    },

    setRole: async (userId, tenantId, role: TenantRole) => {
      const result = await memberships.updateOne({ tenantId, userId }, { $set: { role } });
      return result.matchedCount === 1 ? 'ok' : 'not_found';
    },

    countActiveOwners: (tenantId) => memberships.countDocuments({ tenantId, role: 'owner', status: { $ne: 'disabled' } }),

    revokeSessions: async (userId, now) => {
      await db.collection('refresh_tokens').updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now } });
    },

    tenantInfo: async (tenantId) => {
      const doc = await db.collection<StringIdDoc>('tenants').findOne({ _id: tenantId }, { projection: { name: 1, suspension: 1 } });
      return doc ? { name: String(doc['name'] ?? ''), suspended: doc['suspension'] != null } : null;
    },
  };
};

/* ───────────────────────────── Suplantación ───────────────────────────── */

export const createMongoImpersonationStore = (db: Db): CpImpersonationStore => {
  const collection = db.collection<StringIdDoc>('cp_impersonations');
  const fromDoc = (doc: Document): ImpersonationRecord => ({
    id: String(doc['_id']),
    actor: { accountId: String(doc['actor']['accountId']), role: doc['actor']['role'] },
    userId: String(doc['userId']),
    tenantId: String(doc['tenantId']),
    reason: String(doc['reason']),
    mode: doc['mode'],
    startedAt: new Date(doc['startedAt']),
    expiresAt: new Date(doc['expiresAt']),
    endedAt: doc['endedAt'] ? new Date(doc['endedAt']) : null,
  });
  return {
    insert: async (record) => {
      await collection.insertOne({
        _id: record.id,
        actor: record.actor,
        userId: record.userId,
        tenantId: record.tenantId,
        reason: record.reason,
        mode: record.mode,
        startedAt: record.startedAt,
        expiresAt: record.expiresAt,
        endedAt: null,
      });
    },
    find: async (id) => {
      const doc = await collection.findOne({ _id: id });
      return doc ? fromDoc(doc) : null;
    },
    findLiveByActor: async (accountId, now) => {
      const doc = await collection.findOne({ 'actor.accountId': accountId, endedAt: null, expiresAt: { $gt: now } });
      return doc ? fromDoc(doc) : null;
    },
    end: async (id, now) => (await collection.updateOne({ _id: id, endedAt: null }, { $set: { endedAt: now } })).modifiedCount === 1,
    endAllForActor: async (accountId, now) =>
      (await collection.updateMany({ 'actor.accountId': accountId, endedAt: null }, { $set: { endedAt: now } })).modifiedCount,
  };
};

export const createMongoHandoffStore = (db: Db): CpHandoffStore => {
  const codes = db.collection<StringIdDoc>('cp_impersonation_codes');
  return {
    insert: async (entry) => {
      await codes.insertOne({ _id: entry.codeHash, impersonationId: entry.impersonationId, expiresAt: entry.expiresAt, usedAt: null });
    },
    consume: async (codeHash, now) => {
      const doc = await codes.findOneAndUpdate({ _id: codeHash, usedAt: null, expiresAt: { $gt: now } }, { $set: { usedAt: now } });
      return doc ? { impersonationId: String(doc['impersonationId']) } : null;
    },
  };
};

/* ───────────────────────────── Banderas ───────────────────────────── */

export const createMongoFlagStore = (db: Db): CpFlagStore => {
  const collection = db.collection<StringIdDoc>('cp_flags');
  const fromDoc = (doc: Document): FlagRecord => ({
    key: String(doc['_id']),
    enabled: doc['enabled'] === true,
    overrides: Array.isArray(doc['overrides']) ? doc['overrides'] : [],
    version: Number(doc['version']),
    updatedAt: doc['updatedAt'] ? new Date(doc['updatedAt']) : null,
  });
  return {
    list: async () => (await collection.find().toArray()).map(fromDoc),
    get: async (key) => {
      const doc = await collection.findOne({ _id: key });
      return doc ? fromDoc(doc) : null;
    },
    save: async (record, expectedVersion, now) => {
      // Solo se copian las claves conocidas: el cuerpo de la petición nunca llega entero a Mongo.
      const fields = {
        enabled: record.enabled,
        overrides: record.overrides.map((override) => ({ scope: { kind: override.scope.kind, id: override.scope.id }, enabled: override.enabled })),
        updatedAt: now,
        version: expectedVersion + 1,
      };
      if (expectedVersion === 1) {
        // Primera vez: sin documento todavía. Si otra persona lo creó antes, la clave duplicada es el conflicto.
        try {
          await collection.insertOne({ _id: record.key, ...fields });
          return 'ok';
        } catch (error) {
          if (isDuplicate(error)) {
            return 'conflict';
          }
          throw error;
        }
      }
      const result = await collection.updateOne({ _id: record.key, version: expectedVersion }, { $set: fields });
      return result.matchedCount === 1 ? 'ok' : 'conflict';
    },
  };
};

/* ───────────────────────────── Sandbox ───────────────────────────── */

export const createMongoSandboxStore = (db: Db): CpSandboxStore => {
  const collection = db.collection<StringIdDoc>('cp_sandbox');
  return {
    get: async (accountId) => {
      const doc = await collection.findOne({ _id: accountId });
      if (!doc) {
        return null;
      }
      const overrides: Record<string, boolean> = {};
      for (const [key, value] of Object.entries(doc['flagOverrides'] ?? {})) {
        if (typeof value === 'boolean') {
          overrides[key] = value;
        }
      }
      return {
        emptyState: doc['emptyState'] === true,
        forceError: doc['forceError'] === true,
        forcedStatus: doc['forcedStatus'] === 401 || doc['forcedStatus'] === 403 || doc['forcedStatus'] === 429 ? doc['forcedStatus'] : null,
        latencyMs: typeof doc['latencyMs'] === 'number' ? doc['latencyMs'] : DEFAULT_SCENARIOS.latencyMs,
        quotaExceeded: doc['quotaExceeded'] === true,
        flagOverrides: overrides,
      };
    },
    put: async (accountId, scenarios, now) => {
      await collection.updateOne(
        { _id: accountId },
        {
          $set: {
            emptyState: scenarios.emptyState,
            forceError: scenarios.forceError,
            forcedStatus: scenarios.forcedStatus,
            latencyMs: scenarios.latencyMs,
            quotaExceeded: scenarios.quotaExceeded,
            flagOverrides: scenarios.flagOverrides,
            updatedAt: now,
          },
        },
        { upsert: true },
      );
    },
  };
};

/** Salud de las dependencias: la base de datos con su latencia medida. Otras dependencias se suman como comprobaciones. */
export const createHealthChecks = (
  ping: () => Promise<boolean>,
  now: () => number,
  extra: ReadonlyArray<{ name: string; run: () => Promise<'ok' | 'degraded' | 'down'> }> = [],
): CpHealthChecks => ({
  run: async () => {
    const checks: Array<{ name: string; status: 'ok' | 'degraded' | 'down'; latencyMs: number }> = [];
    const measure = async (name: string, run: () => Promise<'ok' | 'degraded' | 'down'>): Promise<void> => {
      const start = now();
      let status: 'ok' | 'degraded' | 'down';
      try {
        status = await run();
      } catch {
        status = 'down';
      }
      checks.push({ name, status, latencyMs: Math.max(0, Math.round(now() - start)) });
    };
    await measure('database', async () => ((await ping()) ? 'ok' : 'down'));
    for (const check of extra) {
      await measure(check.name, check.run);
    }
    return checks;
  },
});

/* ───────────────────────────── Diseño ───────────────────────────── */

export const createMongoDesignStore = (db: Db): CpDesignStore => {
  const drafts = db.collection<StringIdDoc>('cp_design_drafts');
  const versions = db.collection<StringIdDoc>('cp_design_versions');
  const state = db.collection<StringIdDoc>('cp_design_state');
  const toDraft = (doc: Document): DesignDraftRecord => ({
    accountId: String(doc['_id']),
    tokens: doc['tokens'],
    version: Number(doc['version']),
    updatedAt: new Date(doc['updatedAt']),
    baseVersionId: typeof doc['baseVersionId'] === 'string' ? doc['baseVersionId'] : null,
  });
  const toVersion = (doc: Document): DesignVersionRecord => ({
    id: String(doc['_id']),
    tokens: doc['tokens'],
    note: String(doc['note']),
    publishedAt: new Date(doc['publishedAt']),
    publishedBy: typeof doc['publishedBy'] === 'string' ? doc['publishedBy'] : null,
  });
  return {
    getDraft: async (accountId) => {
      const doc = await drafts.findOne({ _id: accountId });
      return doc ? toDraft(doc) : null;
    },
    saveDraft: async (accountId, tokens, baseVersionId, expectedVersion, now) => {
      const fields = { tokens, baseVersionId, updatedAt: now, version: expectedVersion + 1 };
      if (expectedVersion === 0) {
        try {
          await drafts.insertOne({ _id: accountId, ...fields });
        } catch (error) {
          if (isDuplicate(error)) {
            return 'conflict';
          }
          throw error;
        }
      } else if ((await drafts.updateOne({ _id: accountId, version: expectedVersion }, { $set: fields })).matchedCount !== 1) {
        return 'conflict';
      }
      return { accountId, tokens, baseVersionId, updatedAt: now, version: expectedVersion + 1 };
    },
    activeVersionId: async () => {
      const doc = await state.findOne({ _id: 'active' });
      return doc && typeof doc['versionId'] === 'string' ? doc['versionId'] : null;
    },
    setActiveVersionId: async (id) => {
      await state.updateOne({ _id: 'active' }, { $set: { versionId: id } }, { upsert: true });
    },
    insertVersion: async (version) => {
      await versions.insertOne({
        _id: version.id,
        tokens: version.tokens,
        note: version.note,
        publishedAt: version.publishedAt,
        publishedBy: version.publishedBy,
      });
    },
    getVersion: async (id) => {
      const doc = await versions.findOne({ _id: id });
      return doc ? toVersion(doc) : null;
    },
    listVersions: async (limit) => (await versions.find().sort({ publishedAt: -1, _id: -1 }).limit(limit).toArray()).map(toVersion),
  };
};

/* ───────────────────────────── Precios, promociones y avisos ───────────────────────────── */

const DUP = (error: unknown): boolean => isDuplicate(error);

export const createMongoPricingStore = (db: Db): CpPricingStore => {
  const collection = db.collection<StringIdDoc>('cp_pricing');
  const ID = 'plans';
  return {
    get: async () => {
      const doc = await collection.findOne({ _id: ID });
      if (!doc) return null;
      return {
        config: {
          plans: {
            plan_pro: { launchPriceCopMonth: Number(doc['plans']['plan_pro']['launchPriceCopMonth']), regularPriceCopMonth: Number(doc['plans']['plan_pro']['regularPriceCopMonth']) },
            plan_business: { launchPriceCopMonth: Number(doc['plans']['plan_business']['launchPriceCopMonth']), regularPriceCopMonth: Number(doc['plans']['plan_business']['regularPriceCopMonth']) },
          },
          launchMonths: Number(doc['launchMonths']),
          annualDiscountPercent: Number(doc['annualDiscountPercent']),
        },
        version: Number(doc['version']),
        updatedAt: new Date(doc['updatedAt']),
      };
    },
    save: async (config: PricingConfig, expectedVersion, now) => {
      // Solo se copian las claves conocidas: el cuerpo de la petición nunca llega entero a Mongo.
      const fields = {
        plans: {
          plan_pro: { launchPriceCopMonth: config.plans.plan_pro.launchPriceCopMonth, regularPriceCopMonth: config.plans.plan_pro.regularPriceCopMonth },
          plan_business: { launchPriceCopMonth: config.plans.plan_business.launchPriceCopMonth, regularPriceCopMonth: config.plans.plan_business.regularPriceCopMonth },
        },
        launchMonths: config.launchMonths,
        annualDiscountPercent: config.annualDiscountPercent,
        updatedAt: now,
        version: expectedVersion + 1,
      };
      if (expectedVersion === 1) {
        try {
          await collection.insertOne({ _id: ID, ...fields });
          return 'ok';
        } catch (error) {
          if (DUP(error)) return 'conflict';
          throw error;
        }
      }
      return (await collection.updateOne({ _id: ID, version: expectedVersion }, { $set: fields })).matchedCount === 1 ? 'ok' : 'conflict';
    },
  };
};

export const createMongoPromotionStore = (db: Db): CpPromotionStore => {
  const collection = db.collection<StringIdDoc>('cp_promotions');
  const fromDoc = (doc: Document): PromotionRecord => ({
    id: String(doc['_id']),
    name: String(doc['name']),
    percentOff: Number(doc['percentOff']),
    planIds: Array.isArray(doc['planIds']) ? doc['planIds'].filter((id: unknown) => id === 'plan_pro' || id === 'plan_business') : [],
    startsAt: new Date(doc['startsAt']),
    endsAt: new Date(doc['endsAt']),
    active: doc['active'] === true,
    version: Number(doc['version']),
    createdAt: new Date(doc['createdAt']),
    updatedAt: new Date(doc['updatedAt']),
  });
  const toDoc = (record: PromotionRecord) => ({
    name: record.name,
    percentOff: record.percentOff,
    planIds: [...record.planIds],
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    active: record.active,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
  return {
    list: async () => (await collection.find().sort({ updatedAt: -1, _id: -1 }).toArray()).map(fromDoc),
    get: async (id) => {
      const doc = await collection.findOne({ _id: id });
      return doc ? fromDoc(doc) : null;
    },
    count: () => collection.countDocuments(),
    insert: async (record) => {
      await collection.insertOne({ _id: record.id, ...toDoc(record) });
    },
    save: async (record, expectedVersion) =>
      (await collection.updateOne({ _id: record.id, version: expectedVersion }, { $set: toDoc(record) })).matchedCount === 1 ? 'ok' : 'conflict',
  };
};

export const createMongoBannerStore = (db: Db): CpBannerStore => {
  const collection = db.collection<StringIdDoc>('cp_banners');
  const fromDoc = (doc: Document): BannerRecord => ({
    id: String(doc['_id']),
    placement: doc['placement'] === 'pricing' ? 'pricing' : 'top_bar',
    message: String(doc['message']),
    linkLabel: typeof doc['linkLabel'] === 'string' ? doc['linkLabel'] : null,
    linkUrl: typeof doc['linkUrl'] === 'string' ? doc['linkUrl'] : null,
    tone: doc['tone'] === 'promo' || doc['tone'] === 'warning' ? doc['tone'] : 'info',
    startsAt: new Date(doc['startsAt']),
    endsAt: doc['endsAt'] ? new Date(doc['endsAt']) : null,
    active: doc['active'] === true,
    version: Number(doc['version']),
    updatedAt: new Date(doc['updatedAt']),
  });
  const toDoc = (record: BannerRecord) => ({
    placement: record.placement,
    message: record.message,
    linkLabel: record.linkLabel,
    linkUrl: record.linkUrl,
    tone: record.tone,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    active: record.active,
    version: record.version,
    updatedAt: record.updatedAt,
  });
  return {
    list: async () => (await collection.find().sort({ updatedAt: -1, _id: -1 }).toArray()).map(fromDoc),
    get: async (id) => {
      const doc = await collection.findOne({ _id: id });
      return doc ? fromDoc(doc) : null;
    },
    count: () => collection.countDocuments(),
    insert: async (record) => {
      await collection.insertOne({ _id: record.id, ...toDoc(record) });
    },
    save: async (record, expectedVersion) =>
      (await collection.updateOne({ _id: record.id, version: expectedVersion }, { $set: toDoc(record) })).matchedCount === 1 ? 'ok' : 'conflict',
  };
};
