import { MongoServerError, type Collection, type Db } from 'mongodb';
import type { ChunkPart, TransferStore } from '../application/ports.js';
import { TRANSFER_LIMITS, type ExportJobRecord, type TransferJobRecord } from '../domain/types.js';

type JobDoc = TransferJobRecord & { _id: string };
interface ChunkDoc {
  _id: string;
  tenantId: string;
  jobId: string;
  part: ChunkPart;
  data: string;
  createdAt: Date;
}

const DUPLICATE_KEY = 11000;

export const ensureTransferIndexes = async (db: Db): Promise<void> => {
  const jobs = db.collection('transfer_jobs');
  await jobs.createIndex({ tenantId: 1, kind: 1, createdAt: -1 });
  await jobs.createIndex({ tenantId: 1, keyHash: 1 }, { unique: true, partialFilterExpression: { keyHash: { $type: 'string' } } });
  // Excepción documentada: el trabajo que retoma lo detenido recorre todos los negocios; el filtro parcial lo mantiene diminuto.
  await jobs.createIndex({ updatedAt: 1 }, { partialFilterExpression: { status: { $in: ['queued', 'running', 'applying'] } } });
  const chunks = db.collection('transfer_chunks');
  await chunks.createIndex({ tenantId: 1, jobId: 1, part: 1 });
  // Excepción documentada: el índice TTL no empieza por `tenantId`.
  await chunks.createIndex({ createdAt: 1 }, { expireAfterSeconds: TRANSFER_LIMITS.retentionHours * 3600 });
};

const strip = ({ _id: _unused, ...record }: JobDoc): TransferJobRecord => {
  void _unused;
  return record;
};

export const createMongoTransferStore = (db: Db): TransferStore => {
  const jobs: Collection<JobDoc> = db.collection('transfer_jobs');
  const chunks: Collection<ChunkDoc> = db.collection('transfer_chunks');
  const chunkId = (jobId: string, part: ChunkPart, index: number): string => `${jobId}:${part}:${index}`;

  return {
    insert: async (job) => {
      try {
        await jobs.insertOne({ ...job, _id: job.id });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'exists';
        throw error;
      }
    },
    find: async (tenantId, id) => {
      const doc = await jobs.findOne({ _id: id, tenantId });
      return doc ? strip(doc) : null;
    },
    findExportByKey: async (tenantId, keyHash) => {
      const doc = await jobs.findOne({ tenantId, keyHash });
      const record = doc ? strip(doc) : null;
      const isExport = (value: TransferJobRecord | null): value is ExportJobRecord => value?.kind === 'export';
      return isExport(record) ? record : null;
    },
    list: async (tenantId, kind, limit) => (await jobs.find({ tenantId, kind }).sort({ createdAt: -1 }).limit(limit).toArray()).map(strip),
    save: async (job) => {
      await jobs.replaceOne({ _id: job.id, tenantId: job.tenantId }, job);
    },
    claimImport: async (tenantId, id, confirmKeyHash, now) => {
      const doc = await jobs.findOneAndUpdate(
        { _id: id, tenantId, kind: 'import', status: 'ready' },
        { $set: { status: 'applying', confirmKeyHash, appliedRows: 0, updatedAt: now } },
        { returnDocument: 'after' },
      );
      const record = doc ? strip(doc) : null;
      return record?.kind === 'import' ? record : null;
    },
    claimStuck: async (before, now) => {
      const doc = await jobs.findOneAndUpdate(
        { status: { $in: ['queued', 'running', 'applying'] }, updatedAt: { $lt: before } },
        { $set: { updatedAt: now } },
        { returnDocument: 'after', sort: { updatedAt: 1 } },
      );
      return doc ? strip(doc) : null;
    },
    putChunk: async (tenantId, jobId, part, index, data, now) => {
      await chunks.replaceOne({ _id: chunkId(jobId, part, index), tenantId }, { tenantId, jobId, part, data, createdAt: now }, { upsert: true });
    },
    readChunk: async (tenantId, jobId, part, index) => (await chunks.findOne({ _id: chunkId(jobId, part, index), tenantId }))?.data ?? null,
    removeChunks: async (tenantId, jobId, part) => {
      await chunks.deleteMany({ tenantId, jobId, part });
    },
  };
};
