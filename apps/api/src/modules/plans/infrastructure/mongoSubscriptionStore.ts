import { MongoServerError, type Db } from 'mongodb';
import { globalCollection, tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import { newId } from '../../../shared/ids.js';
import type { PaidTier, PlanId } from '../domain/catalog.js';
import {
  trialEndsAtFrom,
  type BillingInterval,
  type SubscriptionRecord,
  type SubscriptionStatus,
} from '../domain/subscription.js';
import type { SubscriptionStore } from '../application/ports.js';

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
}

/** `tenants` es del módulo de acceso: aquí solo se lee la fecha de alta. */
interface TenantDoc {
  _id: string;
  createdAt?: Date;
}

const COLLECTIONS = { subscriptions: 'subscriptions', tenants: 'tenants' } as const;
const DUPLICATE_KEY = 11000;

export const ensurePlansIndexes = async (db: Db): Promise<void> => {
  // Una suscripción por negocio.
  await tenantCollection(db, COLLECTIONS.subscriptions).ensureIndex({ tenantId: 1 }, { unique: true });
};

const toRecord = (doc: SubscriptionDoc): SubscriptionRecord => ({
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
});

export const createMongoSubscriptionStore = (db: Db): SubscriptionStore => {
  const subscriptions = tenantCollection<SubscriptionDoc>(db, COLLECTIONS.subscriptions);
  const tenants = globalCollection<TenantDoc>(db, COLLECTIONS.tenants);

  const find = async (tenantId: string): Promise<SubscriptionRecord | null> => {
    const doc = await subscriptions.forTenant(tenantId).findOne({ tenantId });
    return doc ? toRecord(doc) : null;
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
        const doc = await subscriptions.forTenant(tenantId).findOneAndUpdate(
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

    setCancelAtPeriodEnd: async (tenantId, value) => {
      await subscriptions.forTenant(tenantId).updateOne({ tenantId }, { $set: { cancelAtPeriodEnd: value } });
    },
  };
};
