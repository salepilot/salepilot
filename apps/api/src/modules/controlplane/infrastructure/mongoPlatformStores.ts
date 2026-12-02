import { MongoServerError, type Db, type Document } from 'mongodb';
import type {
  CpAbuseStore,
  CpPlanImpactPort,
  CpPlansStore,
  CpPrivacyStore,
  CpSandboxTenantStore,
  CpSupportStore,
  CpTenantOverviewPort,
  CpWebhookFailureStore,
  TenantOverviewData,
  WebhookFailureRecord,
} from '../application/ports.js';
import {
  ABUSE_POLICY,
  PLAN_KEYS,
  type AbuseBlockRecord,
  type AbuseCounter,
  type AbuseEventKind,
  type PlanKey,
  type PlansConfig,
  type PrivacyRequestRecord,
  type SupportTicketRecord,
} from '../domain/platform.js';

interface StringIdDoc extends Document {
  _id: string;
}

const DUPLICATE_KEY = 11000;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const isDuplicate = (error: unknown): boolean => error instanceof MongoServerError && error.code === DUPLICATE_KEY;

/**
 * Índices de las colecciones de administración de la plataforma. Excepción documentada a «todo índice empieza por
 * `tenantId`»: son colecciones globales del Control Plane (los datos de negocio solo se leen como estados y conteos).
 */
export const ensurePlatformIndexes = async (db: Db): Promise<void> => {
  await db.collection('cp_webhook_failures').createIndex({ at: -1 });
  await db.collection('cp_webhook_failures').createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection('cp_privacy_requests').createIndex({ status: 1, dueAt: 1 });
  await db.collection('cp_privacy_requests').createIndex({ tenantId: 1, createdAt: -1 });
  await db.collection('cp_support_tickets').createIndex({ status: 1, updatedAt: -1 });
  await db.collection('cp_abuse_counters').createIndex({ bucket: 1 });
  await db.collection('cp_abuse_counters').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection('cp_abuse_blocks').createIndex({ subjectId: 1, expiresAt: -1 });
  await db.collection('cp_abuse_blocks').createIndex({ createdAt: -1 });
  await db.collection('cp_abuse_blocks').createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 });
};

/* ───────────────────────────── Negocios de pruebas ───────────────────────────── */

/** Etiqueta `sandbox: true` del documento del negocio. Solo se lee y escribe ese campo y el nombre. */
export const createMongoSandboxTenantStore = (db: Db): CpSandboxTenantStore => {
  const tenants = db.collection<StringIdDoc>('tenants');
  return {
    get: async (tenantId) => {
      const doc = await tenants.findOne({ _id: tenantId }, { projection: { name: 1, sandbox: 1 } });
      return doc ? { id: doc._id, name: String(doc['name'] ?? ''), sandbox: doc['sandbox'] === true } : null;
    },
    list: async () => (await tenants.find({ sandbox: true }, { projection: { name: 1 } }).sort({ name: 1 }).limit(50).toArray()).map((doc) => ({ id: doc._id, name: String(doc['name'] ?? '') })),
    setLabel: async (tenantId, sandbox) => (await tenants.updateOne({ _id: tenantId }, sandbox ? { $set: { sandbox: true } } : { $unset: { sandbox: '' } })).matchedCount === 1,
  };
};

/* ───────────────────────────── Planes ───────────────────────────── */

const numberMap = (value: unknown): Record<string, number> =>
  value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === 'number')) : {};
const booleanMap = (value: unknown): Record<string, boolean> =>
  value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean')) : {};

export const createMongoPlansStore = (db: Db): CpPlansStore => {
  const collection = db.collection<StringIdDoc>('cp_plans');
  const ID = 'entitlements';
  return {
    get: async () => {
      const doc = await collection.findOne({ _id: ID });
      if (!doc) return null;
      const stored = doc['plans'] ?? {};
      const entry = (planId: PlanKey) => ({ limits: numberMap(stored[planId]?.limits), features: booleanMap(stored[planId]?.features) });
      return {
        config: { plan_free: entry('plan_free'), plan_pro: entry('plan_pro'), plan_business: entry('plan_business') },
        version: Number(doc['version']),
        updatedAt: new Date(doc['updatedAt']),
      };
    },
    save: async (config: PlansConfig, expectedVersion, now) => {
      // Solo se copian claves conocidas con su tipo: el cuerpo de la petición nunca llega entero a Mongo.
      const plans = Object.fromEntries(PLAN_KEYS.map((planId) => [planId, { limits: numberMap(config[planId].limits), features: booleanMap(config[planId].features) }]));
      const fields = { plans, updatedAt: now, version: expectedVersion + 1 };
      if (expectedVersion === 1) {
        try {
          await collection.insertOne({ _id: ID, ...fields });
          return 'ok';
        } catch (error) {
          if (isDuplicate(error)) return 'conflict';
          throw error;
        }
      }
      return (await collection.updateOne({ _id: ID, version: expectedVersion }, { $set: fields })).matchedCount === 1 ? 'ok' : 'conflict';
    },
  };
};

const IMPACT_SCAN_LIMIT = 1000;
const IMPACT_BATCH = 20;

/**
 * Cuántos negocios afectaría un cambio de planes. Lee los ids de las suscripciones del plan (solo `tenantId`) y mide el
 * consumo con el mismo `UsageSource` que usan las guardas (lo entrega `compose.ts`): sin datos de personas.
 */
export const createMongoPlanImpact = (db: Db, usageOf: (tenantId: string, now: Date) => Promise<Readonly<Record<string, number>>>, clock: { now(): Date }): CpPlanImpactPort => {
  const tenantsOn = async (planId: PlanKey): Promise<string[]> =>
    (await db.collection<StringIdDoc>('subscriptions').find({ planId }, { projection: { tenantId: 1 } }).limit(IMPACT_SCAN_LIMIT).toArray()).map((doc) => String(doc['tenantId']));
  return {
    tenantsOnPlan: async (planId) => db.collection('subscriptions').countDocuments({ planId }),
    tenantsOverLimit: async (planId, key, limit) => {
      const ids = await tenantsOn(planId);
      const now = clock.now();
      let over = 0;
      for (let index = 0; index < ids.length; index += IMPACT_BATCH) {
        const used = await Promise.all(ids.slice(index, index + IMPACT_BATCH).map(async (id) => (await usageOf(id, now))[key] ?? 0));
        over += used.filter((value) => value > limit).length;
      }
      return over;
    },
  };
};

/* ───────────────────────────── Webhooks fallidos ───────────────────────────── */

export const createMongoWebhookFailureStore = (db: Db): CpWebhookFailureStore => {
  const collection = db.collection<StringIdDoc>('cp_webhook_failures');
  const REASONS: readonly WebhookFailureRecord['reason'][] = ['invalid_signature', 'bad_payload', 'unknown_tenant', 'rate_limited', 'server_error', 'unavailable'];
  return {
    insert: async (record) => {
      await collection.insertOne({
        _id: record.id,
        provider: record.provider,
        at: record.at,
        status: record.status,
        reason: record.reason,
        tenantId: record.tenantId,
        retryable: record.retryable,
        // Se conservan 14 días: son diagnóstico, no evidencia.
        purgeAt: new Date(record.at.getTime() + 14 * DAY_MS),
      });
    },
    recent: async (limit) =>
      (await collection.find().sort({ at: -1 }).limit(limit).toArray()).map((doc) => ({
        id: doc._id,
        provider: doc['provider'] === 'meta' ? 'meta' : 'payments',
        at: new Date(doc['at']),
        status: Number(doc['status']),
        reason: REASONS.find((reason) => reason === doc['reason']) ?? 'server_error',
        tenantId: typeof doc['tenantId'] === 'string' ? doc['tenantId'] : null,
        retryable: doc['retryable'] === true,
      })),
    countSince: (since) => collection.countDocuments({ at: { $gte: since } }),
  };
};

/* ───────────────────────────── Ficha ampliada del negocio ───────────────────────────── */

const CHANNEL_TYPES = ['whatsapp', 'instagram', 'messenger', 'webchat'] as const;
const CHANNEL_STATUSES = ['connected', 'needs_attention', 'disconnected'] as const;
const INTEGRATION_STATUSES = ['connected', 'syncing', 'sync_error', 'disconnected'] as const;
const STORE_STATUSES = ['draft', 'published', 'suspended'] as const;

/**
 * Estados de canales, tienda e integraciones. Solo se proyectan campos de estado: nunca tokens, identificadores externos,
 * teléfonos, URL de webhooks ni datos de clientes finales.
 */
export const createMongoTenantOverview = (db: Db): CpTenantOverviewPort => ({
  read: async (tenantId): Promise<TenantOverviewData> => {
    const channels = await db
      .collection('channels')
      .find({ tenantId }, { projection: { type: 1, status: 1, statusReason: 1, createdAt: 1, lastSyncAt: 1 } })
      .limit(50)
      .toArray();
    const store = await db.collection('store_settings').findOne({ tenantId }, { projection: { status: 1 } });
    const integrations = await db
      .collection('integrations')
      .find({ tenantId }, { projection: { provider: 1, status: 1, lastErrorCode: 1, lastSyncAt: 1 } })
      .limit(50)
      .toArray();
    return {
      channels: channels.flatMap((doc) => {
        const type = CHANNEL_TYPES.find((value) => value === doc['type']);
        const status = CHANNEL_STATUSES.find((value) => value === doc['status']);
        return type && status
          ? [{ type, status, statusReason: typeof doc['statusReason'] === 'string' ? doc['statusReason'] : null, connectedAt: new Date(doc['createdAt']), lastSyncAt: doc['lastSyncAt'] ? new Date(doc['lastSyncAt']) : null }]
          : [];
      }),
      storeStatus: STORE_STATUSES.find((value) => value === store?.['status']) ?? 'none',
      integrations: integrations.flatMap((doc) => {
        const status = INTEGRATION_STATUSES.find((value) => value === doc['status']);
        return status && typeof doc['provider'] === 'string'
          ? [{ provider: doc['provider'], status, lastErrorCode: typeof doc['lastErrorCode'] === 'string' ? doc['lastErrorCode'] : null, lastSyncAt: doc['lastSyncAt'] ? new Date(doc['lastSyncAt']) : null }]
          : [];
      }),
    };
  },
});

/* ───────────────────────────── Privacidad ───────────────────────────── */

export const createMongoPrivacyStore = (db: Db): CpPrivacyStore => {
  const collection = db.collection<StringIdDoc>('cp_privacy_requests');
  const fromDoc = (doc: Document): PrivacyRequestRecord => ({
    id: String(doc['_id']),
    tenantId: String(doc['tenantId']),
    kind: doc['kind'] === 'export' ? 'export' : 'erasure',
    channel: doc['channel'] === 'support' || doc['channel'] === 'panel' ? doc['channel'] : 'email',
    reference: String(doc['reference']),
    receivedAt: new Date(doc['receivedAt']),
    dueAt: new Date(doc['dueAt']),
    status: doc['status'] === 'done' || doc['status'] === 'rejected' ? doc['status'] : 'pending',
    attendedAt: doc['attendedAt'] ? new Date(doc['attendedAt']) : null,
    attendedBy: doc['attendedBy'] ? { accountId: String(doc['attendedBy'].accountId), role: String(doc['attendedBy'].role) } : null,
    evidence: typeof doc['evidence'] === 'string' ? doc['evidence'] : null,
    createdAt: new Date(doc['createdAt']),
  });
  return {
    list: async (filter, limit) => {
      const query: Document = {};
      if (filter.status) query['status'] = filter.status;
      if (filter.tenantId) query['tenantId'] = filter.tenantId;
      // Primero lo pendiente y lo que vence antes; luego lo cerrado, lo más reciente primero.
      const items = (await collection.find(query).sort({ dueAt: 1 }).limit(limit).toArray()).map(fromDoc);
      return [...items.filter((item) => item.status === 'pending'), ...items.filter((item) => item.status !== 'pending').reverse()];
    },
    get: async (id) => {
      const doc = await collection.findOne({ _id: id });
      return doc ? fromDoc(doc) : null;
    },
    insert: async (record) => {
      await collection.insertOne({
        _id: record.id,
        tenantId: record.tenantId,
        kind: record.kind,
        channel: record.channel,
        reference: record.reference,
        receivedAt: record.receivedAt,
        dueAt: record.dueAt,
        status: record.status,
        attendedAt: null,
        attendedBy: null,
        evidence: null,
        createdAt: record.createdAt,
      });
    },
    close: async (id, update) =>
      (
        await collection.updateOne(
          { _id: id, status: 'pending' },
          { $set: { status: update.status, attendedAt: update.attendedAt, attendedBy: { accountId: update.attendedBy.accountId, role: update.attendedBy.role }, evidence: update.evidence } },
        )
      ).matchedCount === 1,
  };
};

/* ───────────────────────────── Soporte ───────────────────────────── */

export const createMongoSupportStore = (db: Db): CpSupportStore => {
  const collection = db.collection<StringIdDoc>('cp_support_tickets');
  const fromDoc = (doc: Document): SupportTicketRecord => ({
    id: String(doc['_id']),
    tenantId: typeof doc['tenantId'] === 'string' ? doc['tenantId'] : null,
    kind: doc['kind'] === 'complaint' || doc['kind'] === 'claim' || doc['kind'] === 'suggestion' || doc['kind'] === 'support' ? doc['kind'] : 'petition',
    subject: String(doc['subject']),
    summary: String(doc['summary']),
    priority: doc['priority'] === 'low' || doc['priority'] === 'high' ? doc['priority'] : 'normal',
    status: doc['status'] === 'in_progress' || doc['status'] === 'waiting' || doc['status'] === 'resolved' ? doc['status'] : 'open',
    assignee: doc['assignee'] ? { accountId: String(doc['assignee'].accountId), label: String(doc['assignee'].label) } : null,
    resolution: typeof doc['resolution'] === 'string' ? doc['resolution'] : null,
    version: Number(doc['version']),
    createdAt: new Date(doc['createdAt']),
    updatedAt: new Date(doc['updatedAt']),
  });
  const toDoc = (record: SupportTicketRecord) => ({
    tenantId: record.tenantId,
    kind: record.kind,
    subject: record.subject,
    summary: record.summary,
    priority: record.priority,
    status: record.status,
    assignee: record.assignee ? { accountId: record.assignee.accountId, label: record.assignee.label } : null,
    resolution: record.resolution,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
  return {
    list: async (status, limit) => (await collection.find(status ? { status } : {}).sort({ updatedAt: -1, _id: -1 }).limit(limit).toArray()).map(fromDoc),
    get: async (id) => {
      const doc = await collection.findOne({ _id: id });
      return doc ? fromDoc(doc) : null;
    },
    count: () => collection.countDocuments(),
    insert: async (record) => {
      await collection.insertOne({ _id: record.id, ...toDoc(record) });
    },
    save: async (record, expectedVersion) => ((await collection.updateOne({ _id: record.id, version: expectedVersion }, { $set: toDoc(record) })).matchedCount === 1 ? 'ok' : 'conflict'),
  };
};

/* ───────────────────────────── Abuso ───────────────────────────── */

/** Registro de eventos (lo usa el observador del servidor) más lectura y bloqueos (lo usa el Control Plane). */
export interface AbuseEventRecorder {
  record(event: { kind: AbuseEventKind; ipId: string; tenantId: string | null; at: Date }): Promise<void>;
  /** Ids de origen con bloqueo vigente. */
  activeSubjects(now: Date): Promise<string[]>;
}

export const createMongoAbuseStore = (db: Db): CpAbuseStore & AbuseEventRecorder => {
  const counters = db.collection<StringIdDoc>('cp_abuse_counters');
  const blocks = db.collection<StringIdDoc>('cp_abuse_blocks');
  const blockFromDoc = (doc: Document): AbuseBlockRecord => ({
    id: String(doc['_id']),
    subjectId: String(doc['subjectId']),
    reason: String(doc['reason']),
    createdBy: { accountId: String(doc['createdBy'].accountId), role: String(doc['createdBy'].role) },
    createdAt: new Date(doc['createdAt']),
    expiresAt: new Date(doc['expiresAt']),
    releasedAt: doc['releasedAt'] ? new Date(doc['releasedAt']) : null,
  });
  const bump = async (kind: 'ip' | 'tenant', subjectId: string, tenantId: string | null, event: AbuseEventKind, at: Date): Promise<void> => {
    const bucket = new Date(Math.floor(at.getTime() / HOUR_MS) * HOUR_MS);
    await counters.updateOne(
      { _id: `${bucket.getTime()}:${kind}:${subjectId}` },
      {
        $inc: event === 'rate_limited' ? { rateLimited: 1 } : { authFailures: 1 },
        $set: { kind, subjectId, tenantId, bucket, lastAt: at },
        $setOnInsert: { expiresAt: new Date(bucket.getTime() + ABUSE_POLICY.retentionDays * DAY_MS) },
      },
      { upsert: true },
    );
  };
  return {
    record: async ({ kind, ipId, tenantId, at }) => {
      await bump('ip', ipId, null, kind, at);
      if (tenantId !== null) await bump('tenant', tenantId, tenantId, kind, at);
    },
    activeSubjects: async (now) => (await blocks.find({ releasedAt: null, expiresAt: { $gt: now } }, { projection: { subjectId: 1 } }).limit(ABUSE_POLICY.maxActiveBlocks).toArray()).map((doc) => String(doc['subjectId'])),
    counters: async (since): Promise<AbuseCounter[]> => {
      const rows = await counters
        .aggregate<Document>([
          { $match: { bucket: { $gte: new Date(Math.floor(since.getTime() / HOUR_MS) * HOUR_MS) } } },
          {
            $group: {
              _id: { kind: '$kind', subjectId: '$subjectId' },
              tenantId: { $first: '$tenantId' },
              rateLimited: { $sum: { $ifNull: ['$rateLimited', 0] } },
              authFailures: { $sum: { $ifNull: ['$authFailures', 0] } },
              lastAt: { $max: '$lastAt' },
            },
          },
          { $match: { $or: [{ rateLimited: { $gte: ABUSE_POLICY.rateLimitedThreshold } }, { authFailures: { $gte: ABUSE_POLICY.authFailuresThreshold } }] } },
          { $sort: { lastAt: -1 } },
          { $limit: ABUSE_POLICY.maxListed },
        ])
        .toArray();
      return rows.map((row) => ({
        subjectId: String(row['_id'].subjectId),
        kind: row['_id'].kind === 'tenant' ? 'tenant' : 'ip',
        tenantId: typeof row['tenantId'] === 'string' ? row['tenantId'] : null,
        rateLimited: Number(row['rateLimited']),
        authFailures: Number(row['authFailures']),
        lastAt: new Date(row['lastAt']),
      }));
    },
    blocks: async (since) => (await blocks.find({ $or: [{ createdAt: { $gte: since } }, { releasedAt: null, expiresAt: { $gt: since } }] }).sort({ createdAt: -1 }).limit(ABUSE_POLICY.maxListed).toArray()).map(blockFromDoc),
    getBlock: async (id) => {
      const doc = await blocks.findOne({ _id: id });
      return doc ? blockFromDoc(doc) : null;
    },
    findActiveBlock: async (subjectId, now) => {
      const doc = await blocks.findOne({ subjectId, releasedAt: null, expiresAt: { $gt: now } });
      return doc ? blockFromDoc(doc) : null;
    },
    countActiveBlocks: (now) => blocks.countDocuments({ releasedAt: null, expiresAt: { $gt: now } }),
    insertBlock: async (record) => {
      await blocks.insertOne({
        _id: record.id,
        subjectId: record.subjectId,
        reason: record.reason,
        createdBy: { accountId: record.createdBy.accountId, role: record.createdBy.role },
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        releasedAt: null,
        // Mongo borra el registro 30 días después de vencer (la evidencia queda en el Audit Log).
        purgeAt: new Date(record.expiresAt.getTime() + 30 * DAY_MS),
      });
    },
    releaseBlock: async (id, now) => (await blocks.updateOne({ _id: id, releasedAt: null, expiresAt: { $gt: now } }, { $set: { releasedAt: now } })).matchedCount === 1,
  };
};
