import { MongoServerError, type Db } from 'mongodb';
import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { CpDesignStore } from '../application/ports.js';
import type { DesignDraftRecord, DesignTokens, DesignVersionRecord } from '../domain/design.js';

interface DraftDoc {
  _id: string;
  tokens: DesignTokens;
  version: number;
  updatedAt: Date;
  baseVersionId: string | null;
}

interface VersionDoc {
  _id: string;
  tokens: DesignTokens;
  note: string;
  publishedAt: Date;
  publishedBy: string | null;
}

interface StateDoc {
  _id: string;
  activeVersionId: string | null;
}

const DUPLICATE_KEY = 11000;
const STATE_ID = 'active';

const toDraft = (doc: DraftDoc): DesignDraftRecord => ({ accountId: doc._id, tokens: doc.tokens, version: doc.version, updatedAt: doc.updatedAt, baseVersionId: doc.baseVersionId });
const toVersion = (doc: VersionDoc): DesignVersionRecord => ({ id: doc._id, tokens: doc.tokens, note: doc.note, publishedAt: doc.publishedAt, publishedBy: doc.publishedBy });

/**
 * Diseño de la plataforma: borrador por cuenta (`cp_design_drafts`), versiones inmutables (`cp_design_versions`) y el
 * puntero a la versión activa (`cp_design_state`). Configuración, no datos de negocio ni de personas.
 */
export const createMongoDesignStore = (db: Db): CpDesignStore => {
  const drafts = globalCollection<DraftDoc>(db, 'cp_design_drafts');
  const versions = globalCollection<VersionDoc>(db, 'cp_design_versions');
  const state = globalCollection<StateDoc>(db, 'cp_design_state');
  return {
    getDraft: async (accountId) => {
      const doc = await drafts.findOne({ _id: accountId });
      return doc ? toDraft(doc) : null;
    },
    saveDraft: async (accountId, expectedVersion, tokens, baseVersionId, at) => {
      if (expectedVersion === 0) {
        try {
          await drafts.insertOne({ _id: accountId, tokens, version: 1, updatedAt: at, baseVersionId });
          return 'ok';
        } catch (error) {
          if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'conflict';
          throw error;
        }
      }
      const result = await drafts.updateOne({ _id: accountId, version: expectedVersion }, { $set: { tokens, baseVersionId, updatedAt: at }, $inc: { version: 1 } });
      return result.matchedCount === 1 ? 'ok' : 'conflict';
    },
    activeVersionId: async () => (await state.findOne({ _id: STATE_ID }))?.activeVersionId ?? null,
    setActive: async (versionId) => {
      await state.updateOne({ _id: STATE_ID }, { $set: { activeVersionId: versionId } }, { upsert: true });
    },
    getVersion: async (id) => {
      const doc = await versions.findOne({ _id: id });
      return doc ? toVersion(doc) : null;
    },
    listVersions: async () => (await versions.find().sort({ publishedAt: -1, _id: -1 }).toArray()).map(toVersion),
    countVersions: async () => versions.countDocuments(),
    insertVersion: async (version) => {
      await versions.insertOne({ _id: version.id, tokens: version.tokens, note: version.note, publishedAt: version.publishedAt, publishedBy: version.publishedBy });
    },
    deleteVersion: async (id) => {
      await versions.deleteOne({ _id: id });
    },
  };
};
