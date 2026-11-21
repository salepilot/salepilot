import { MongoServerError, type Db } from 'mongodb';
import { tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { StoreSettingsStore } from '../application/ports.js';
import type {
  StoreAppearance,
  StoreAssistantSettings,
  StoreDeliveryOption,
  StoreLegalData,
  StoreManualPayments,
  StorePolicies,
  StorePurchaseRules,
  StoreRutFileRecord,
  StoreSettingsRecord,
  StoreStatus,
} from '../domain/types.js';

/** Un documento por negocio. `tenantId` y `slug` son únicos; el `_id` es el `tenantId`. */
export interface StoreSettingsDoc {
  _id: string;
  tenantId: string;
  slug: string;
  status: StoreStatus;
  suspendedReason: string | null;
  version: number;
  legalData: StoreLegalData;
  policies: StorePolicies;
  policiesVersion: number;
  policiesUpdatedAt: Date | null;
  pqrChannelUrl: string;
  termsUrl: string;
  privacyUrl: string;
  assistant: StoreAssistantSettings;
  legalReviewedDate: string | null;
  appearance: StoreAppearance;
  publishedAppearance: StoreAppearance;
  /** Ausentes en las tiendas creadas antes de las versiones de apariencia y del RUT privado. */
  publishedAppearanceVersionId?: string | null;
  rutFile?: StoreRutFileRecord | null;
  purchaseRules: StorePurchaseRules;
  manualPayments: StoreManualPayments;
  /** Ausente en las tiendas creadas antes de B12b. */
  deliveryOptions?: StoreDeliveryOption[];
  createdAt: Date;
  updatedAt: Date;
}

const COLLECTION = 'store_settings';
const DUPLICATE_KEY = 11000;

export const ensureStoreSettingsIndexes = async (db: Db): Promise<void> => {
  // El slug es global (es el subdominio de la tienda pública); por negocio basta el `_id`, que es el `tenantId`.
  await tenantCollection(db, COLLECTION).ensureIndex({ slug: 1 }, { unique: true });
  await tenantCollection(db, COLLECTION).ensureIndex({ tenantId: 1 }, { unique: true });
};

export const toRecord = (doc: StoreSettingsDoc): StoreSettingsRecord => ({
  tenantId: doc.tenantId,
  slug: doc.slug,
  status: doc.status,
  suspendedReason: doc.suspendedReason,
  version: doc.version,
  legalData: doc.legalData,
  policies: doc.policies,
  policiesVersion: doc.policiesVersion,
  policiesUpdatedAt: doc.policiesUpdatedAt,
  pqrChannelUrl: doc.pqrChannelUrl,
  termsUrl: doc.termsUrl,
  privacyUrl: doc.privacyUrl,
  assistant: doc.assistant,
  legalReviewedDate: doc.legalReviewedDate,
  appearance: doc.appearance,
  publishedAppearance: doc.publishedAppearance,
  publishedAppearanceVersionId: doc.publishedAppearanceVersionId ?? null,
  rutFile: doc.rutFile ?? null,
  purchaseRules: doc.purchaseRules,
  manualPayments: doc.manualPayments,
  deliveryOptions: doc.deliveryOptions ?? [],
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const policiesChanged = (a: StorePolicies, b: StorePolicies): boolean =>
  (Object.keys(a) as Array<keyof StorePolicies>).some((key) => a[key] !== b[key]);

export const createMongoStoreSettingsStore = (db: Db): StoreSettingsStore => {
  const settings = tenantCollection<StoreSettingsDoc>(db, COLLECTION);

  return {
    findByTenant: async (tenantId) => {
      const doc = await settings.forTenant(tenantId).findOne({ tenantId });
      return doc ? toRecord(doc) : null;
    },

    findBySlug: async (slug) => {
      const doc = await settings.crossTenantRead('Tienda pública: el slug del host identifica al negocio').findOne({ slug });
      return doc ? toRecord(doc) : null;
    },

    insert: async (record) => {
      try {
        await settings.forTenant(record.tenantId).insertOne({ _id: record.tenantId, ...record });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          // Qué índice falló: el del slug (otro negocio lo usa) o el del negocio (ya tenía configuración).
          const pattern: unknown = error.keyPattern;
          return typeof pattern === 'object' && pattern !== null && 'slug' in pattern ? 'slug_taken' : 'exists';
        }
        throw error;
      }
    },

    applyChange: async (tenantId, change, now) => {
      const current = await settings.forTenant(tenantId).findOne({ tenantId });
      if (!current) return 'missing';
      const changedPolicies = policiesChanged(current.policies, change.policies);
      // La versión del filtro es el control de concurrencia: si otra persona guardó entre medias, no se aplica.
      const updated = await settings.forTenant(tenantId).findOneAndUpdate(
        { tenantId, version: change.version },
        {
          $set: {
            legalData: change.legalData,
            policies: change.policies,
            pqrChannelUrl: change.pqrChannelUrl,
            termsUrl: change.termsUrl,
            privacyUrl: change.privacyUrl,
            assistant: change.assistant,
            legalReviewedDate: change.legalReviewedDate,
            updatedAt: now,
            ...(changedPolicies ? { policiesUpdatedAt: now } : {}),
          },
          $inc: { version: 1, ...(changedPolicies ? { policiesVersion: 1 } : {}) },
        },
        { returnDocument: 'after' },
      );
      return updated ? toRecord(updated) : 'conflict';
    },

    setPurchaseRules: async (tenantId, rules, now) => {
      const updated = await settings.forTenant(tenantId).findOneAndUpdate(
        { tenantId },
        { $set: { purchaseRules: rules, updatedAt: now }, $inc: { version: 1 } },
        { returnDocument: 'after' },
      );
      return updated ? toRecord(updated) : 'missing';
    },

    setManualPayments: async (tenantId, payments, now) => {
      const updated = await settings.forTenant(tenantId).findOneAndUpdate(
        { tenantId },
        { $set: { manualPayments: payments, updatedAt: now }, $inc: { version: 1 } },
        { returnDocument: 'after' },
      );
      return updated ? toRecord(updated) : 'missing';
    },

    setDeliveryOptions: async (tenantId, options, now) => {
      const updated = await settings.forTenant(tenantId).findOneAndUpdate(
        { tenantId },
        { $set: { deliveryOptions: options, updatedAt: now }, $inc: { version: 1 } },
        { returnDocument: 'after' },
      );
      return updated ? toRecord(updated) : 'missing';
    },

    setStatus: async (tenantId, status, now) => {
      const current = await settings.forTenant(tenantId).findOne({ tenantId });
      if (!current) return 'missing';
      const updated = await settings.forTenant(tenantId).findOneAndUpdate(
        { tenantId },
        {
          $set: {
            status,
            suspendedReason: null,
            updatedAt: now,
            // Publicar congela el borrador como lo que ve el público.
            ...(status === 'published' ? { publishedAppearance: current.appearance } : {}),
          },
          $inc: { version: 1 },
        },
        { returnDocument: 'after' },
      );
      return updated ? toRecord(updated) : 'missing';
    },
  };
};
