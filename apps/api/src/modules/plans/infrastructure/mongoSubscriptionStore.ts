import { MongoServerError, type Collection, type Db } from 'mongodb';
import { newId } from '../../../shared/ids.js';
import type { LimitKey, Limits, PaidTier, PlanId } from '../domain/catalog.js';
import type { QuotaGrantRecord } from '../domain/adminPolicy.js';
import {
  trialEndsAtFrom,
  type BillingInterval,
  type SubscriptionRecord,
  type SubscriptionStatus,
} from '../domain/subscription.js';
import type { QuotaGrantStore, SubscriptionStore } from '../application/ports.js';

interface SubscriptionDoc {
  _id: string;
  tenantId: string;
  planId: PlanId;
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  billingInterval: BillingInterval | null;
  subscribedAt: Date | null;
  pendingPlan: PaidTier | null;
  pendingChangeAt: Date | null;
  createdAt: Date;
  manual?: boolean;
  trialExtensions?: number;
  lastChargeId?: string | null;
  renewalNoticeFor?: Date | null;
}

interface GrantDoc {
  _id: string;
  tenantId: string;
  limitKey: LimitKey;
  extra: number;
  expiresAt: Date;
  reason: string;
  grantedByRole: string;
  createdAt: Date;
  revokedAt: Date | null;
}

/** `tenants` es del módulo de acceso: aquí solo se lee la fecha de alta. */
interface TenantDoc {
  _id: string;
  createdAt?: Date;
}

const COLLECTIONS = { subscriptions: 'subscriptions', tenants: 'tenants', grants: 'quota_grants' } as const;
const DUPLICATE_KEY = 11000;

export const ensurePlansIndexes = async (db: Db): Promise<void> => {
  // Una suscripción por negocio.
  await db.collection(COLLECTIONS.subscriptions).createIndex({ tenantId: 1 }, { unique: true });
  await db.collection(COLLECTIONS.grants).createIndex({ tenantId: 1, expiresAt: -1 });
};

const toRecord = (doc: SubscriptionDoc, limitBonus: Partial<Limits> = {}): SubscriptionRecord => ({
  id: doc._id,
  tenantId: doc.tenantId,
  planId: doc.planId,
  status: doc.status,
  trialEndsAt: doc.trialEndsAt,
  currentPeriodEnd: doc.currentPeriodEnd,
  cancelAtPeriodEnd: doc.cancelAtPeriodEnd,
  billingInterval: doc.billingInterval,
  subscribedAt: doc.subscribedAt,
  pendingPlan: doc.pendingPlan,
  pendingChangeAt: doc.pendingChangeAt,
  createdAt: doc.createdAt,
  manual: doc.manual === true,
  trialExtensions: doc.trialExtensions ?? 0,
  limitBonus,
  lastChargeId: doc.lastChargeId ?? null,
  renewalNoticeFor: doc.renewalNoticeFor ?? null,
});

const toGrant = (doc: GrantDoc): QuotaGrantRecord => ({
  id: doc._id,
  tenantId: doc.tenantId,
  limitKey: doc.limitKey,
  extra: doc.extra,
  expiresAt: doc.expiresAt,
  reason: doc.reason,
  grantedByRole: doc.grantedByRole,
  createdAt: doc.createdAt,
  revokedAt: doc.revokedAt,
});

export const createMongoSubscriptionStore = (db: Db): SubscriptionStore => {
  const subscriptions: Collection<SubscriptionDoc> = db.collection(COLLECTIONS.subscriptions);
  const tenants: Collection<TenantDoc> = db.collection(COLLECTIONS.tenants);

  const grants: Collection<GrantDoc> = db.collection(COLLECTIONS.grants);

  /** Suma de los cupos extra vigentes por límite. Una lectura por consulta de la suscripción, por el índice del negocio. */
  const bonusOf = async (tenantId: string): Promise<Partial<Limits>> => {
    const active = await grants.find({ tenantId, revokedAt: null, expiresAt: { $gt: new Date() } }).toArray();
    const bonus: Partial<Limits> = {};
    for (const grant of active) {
      bonus[grant.limitKey] = (bonus[grant.limitKey] ?? 0) + grant.extra;
    }
    return bonus;
  };

  const find = async (tenantId: string): Promise<SubscriptionRecord | null> => {
    const doc = await subscriptions.findOne({ tenantId });
    return doc ? toRecord(doc, await bonusOf(tenantId)) : null;
  };

  return {
    find,

    ensureTrial: async (tenantId, startedAt) => {
      const insert = {
        _id: newId('sub'),
        planId: 'plan_free' as const,
        status: 'trialing' as const,
        trialEndsAt: trialEndsAtFrom(startedAt),
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        billingInterval: null,
        subscribedAt: null,
        pendingPlan: null,
        pendingChangeAt: null,
        createdAt: startedAt,
      };
      try {
        const doc = await subscriptions.findOneAndUpdate(
          { tenantId },
          { $setOnInsert: { ...insert, tenantId } },
          { upsert: true, returnDocument: 'after' },
        );
        if (doc) {
          return toRecord(doc);
        }
      } catch (error) {
        // Dos peticiones simultáneas: gana una y la otra lee lo que la primera creó.
        if (!(error instanceof MongoServerError && error.code === DUPLICATE_KEY)) {
          throw error;
        }
      }
      const existing = await find(tenantId);
      if (!existing) {
        throw new Error('No se pudo crear la suscripción del negocio.');
      }
      return existing;
    },

    tenantCreatedAt: async (tenantId) => (await tenants.findOne({ _id: tenantId }))?.createdAt ?? null,

    applyPaidPeriod: async (tenantId, chargeId, period) => {
      // Compare-and-set por cobro: un evento repetido o simultáneo del mismo cobro no extiende el periodo dos veces.
      const result = await subscriptions.updateOne(
        { tenantId, lastChargeId: { $ne: chargeId } },
        {
          $set: {
            planId: period.planId,
            status: 'active',
            billingInterval: period.billingInterval,
            subscribedAt: period.subscribedAt,
            currentPeriodEnd: period.currentPeriodEnd,
            cancelAtPeriodEnd: false,
            trialEndsAt: null,
            manual: false,
            pendingPlan: null,
            pendingChangeAt: null,
            lastChargeId: chargeId,
          },
        },
      );
      return result.modifiedCount === 1;
    },

    revokeCharge: async (tenantId, chargeId, now) => {
      // La pasarela anuló el cobro que dio el último periodo: la suscripción termina ahora (solo lectura).
      const result = await subscriptions.updateOne(
        { tenantId, lastChargeId: chargeId },
        { $set: { status: 'canceled', currentPeriodEnd: now, cancelAtPeriodEnd: false, pendingPlan: null, pendingChangeAt: null } },
      );
      return result.modifiedCount === 1;
    },

    setPendingPlan: async (tenantId, pendingPlan, pendingChangeAt) => {
      await subscriptions.updateOne({ tenantId }, { $set: { pendingPlan, pendingChangeAt } });
    },

    markRenewalNotice: async (tenantId, periodEnd) => {
      // Una vez por vencimiento: solo si aún no se avisó de ESTE fin de periodo (atómico entre instancias).
      const result = await subscriptions.updateOne(
        { tenantId, currentPeriodEnd: periodEnd, renewalNoticeFor: { $ne: periodEnd } },
        { $set: { renewalNoticeFor: periodEnd } },
      );
      return result.modifiedCount === 1;
    },

    listRenewalCandidates: async (from, to, limit) =>
      (
        await subscriptions
          .find({ status: { $in: ['active', 'past_due'] }, manual: { $ne: true }, cancelAtPeriodEnd: false, currentPeriodEnd: { $gte: from, $lt: to } })
          .sort({ currentPeriodEnd: 1 })
          .limit(limit)
          .toArray()
      ).map((doc) => toRecord(doc)),

    setCancelAtPeriodEnd: async (tenantId, value) => {
      await subscriptions.updateOne({ tenantId }, { $set: { cancelAtPeriodEnd: value } });
    },

    extendTrial: async (tenantId, trialEndsAt, maxExtensions) => {
      // Solo si no paga (prueba en curso o vencida) y no llegó al máximo: la condición y el cambio son una sola operación.
      const result = await subscriptions.updateOne(
        { tenantId, status: 'trialing', $or: [{ trialExtensions: { $exists: false } }, { trialExtensions: { $lt: maxExtensions } }] },
        { $set: { trialEndsAt }, $inc: { trialExtensions: 1 } },
      );
      return result.modifiedCount === 1;
    },

    forceState: async (tenantId, fields) => {
      await subscriptions.updateOne(
        { tenantId },
        {
          $set: {
            planId: fields.planId,
            status: fields.status,
            trialEndsAt: fields.trialEndsAt,
            currentPeriodEnd: fields.currentPeriodEnd,
            subscribedAt: fields.subscribedAt,
            billingInterval: fields.billingInterval,
            cancelAtPeriodEnd: fields.cancelAtPeriodEnd,
            manual: fields.manual,
            trialExtensions: fields.trialExtensions,
            pendingPlan: null,
            pendingChangeAt: null,
          },
        },
      );
    },

    setManualPlan: async (tenantId, input) => {
      // Una suscripción activa o en mora que NO es manual la cobra la pasarela: no se reemplaza a mano.
      const result = await subscriptions.updateOne(
        { tenantId, $nor: [{ status: { $in: ['active', 'past_due'] }, manual: { $ne: true }, billingInterval: { $ne: null } }] },
        {
          $set: {
            planId: input.planId,
            status: 'active',
            billingInterval: 'month',
            subscribedAt: input.subscribedAt,
            currentPeriodEnd: input.currentPeriodEnd,
            cancelAtPeriodEnd: false,
            pendingPlan: null,
            pendingChangeAt: null,
            trialEndsAt: null,
            manual: true,
          },
        },
      );
      return result.matchedCount === 1;
    },
  };
};

export const createMongoQuotaGrantStore = (db: Db): QuotaGrantStore => {
  const grants: Collection<GrantDoc> = db.collection(COLLECTIONS.grants);
  return {
    list: async (tenantId) => (await grants.find({ tenantId }).sort({ createdAt: -1 }).limit(100).toArray()).map(toGrant),
    insert: async (grant) => {
      await grants.insertOne({
        _id: grant.id,
        tenantId: grant.tenantId,
        limitKey: grant.limitKey,
        extra: grant.extra,
        expiresAt: grant.expiresAt,
        reason: grant.reason,
        grantedByRole: grant.grantedByRole,
        createdAt: grant.createdAt,
        revokedAt: null,
      });
    },
    revoke: async (tenantId, grantId, now) =>
      (await grants.updateOne({ _id: grantId, tenantId, revokedAt: null, expiresAt: { $gt: now } }, { $set: { revokedAt: now } })).modifiedCount === 1,
    countActive: (tenantId, now) => grants.countDocuments({ tenantId, revokedAt: null, expiresAt: { $gt: now } }),
  };
};
