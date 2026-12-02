import { MongoServerError, type Collection, type Db } from 'mongodb';
import { AppError } from '../../shared/errors.js';
import { newId } from '../../shared/ids.js';
import { UpstreamError } from '../../shared/http/httpClient.js';
import type {
  DueRunSummary,
  JobPayload,
  JobSystem,
  QueuedHandler,
  ScheduledHandler,
  ScheduledRunInfo,
  ScheduledTrigger,
} from '../../shared/jobs/types.js';

interface JobDoc {
  _id: string;
  name: string;
  tenantId: string | null;
  payload: JobPayload;
  status: 'queued' | 'running' | 'done' | 'failed';
  runAt: Date;
  attempts: number;
  maxAttempts: number;
  /** Fin del bloqueo de un trabajo en ejecución: si la instancia cae, otra lo retoma al vencer. */
  lockedUntil: Date | null;
  /** Solo existe mientras el trabajo está vigente (en cola o ejecutándose): el índice único evita duplicados. */
  activeKey?: string;
  /** Código corto del último fallo; nunca el mensaje ni datos del proveedor (pueden traer secretos). */
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
  /** Mongo borra el trabajo terminado en esta fecha (TTL). */
  purgeAt?: Date;
}

interface LockDoc {
  _id: string;
  lockedUntil: Date;
}

interface RunDoc {
  _id: string;
  lastRunAt: Date;
  status: 'completed' | 'failed' | 'skipped';
  durationMs: number;
  error: string | null;
  trigger: ScheduledTrigger;
  summary: Record<string, string | number | boolean>;
}

interface StateDoc {
  _id: string;
  value: string | null;
}

const COLLECTIONS = { jobs: 'jobs', locks: 'job_locks', state: 'job_state', runs: 'job_runs' } as const;
const DUPLICATE_KEY = 11000;
const DAY_MS = 86_400_000;

/** PROPUESTA (ajustable): política de la cola. */
export const JOB_POLICY = {
  /** Intentos por defecto de un trabajo en cola. */
  maxAttempts: 5,
  /** Espera tras el primer fallo; se duplica en cada intento. */
  baseRetryMs: 30_000,
  maxRetryMs: 3_600_000,
  /** Un trabajo en ejecución se considera abandonado pasado este tiempo. */
  lockMs: 5 * 60_000,
  /** Un trabajo programado en curso bloquea nuevas corridas este tiempo como máximo. */
  scheduledLockMs: 15 * 60_000,
  doneRetentionMs: 7 * DAY_MS,
  failedRetentionMs: 30 * DAY_MS,
} as const;

export const retryDelayMs = (attempt: number): number =>
  Math.min(JOB_POLICY.baseRetryMs * 2 ** Math.max(0, attempt - 1), JOB_POLICY.maxRetryMs);

/** Código corto y sin datos sensibles para `lastError`. */
const errorCodeOf = (error: unknown): string => {
  if (error instanceof AppError) {
    return error.code;
  }
  if (error instanceof UpstreamError) {
    return `${error.provider}:${error.kind}${error.status === null ? '' : `:${error.status}`}`;
  }
  return error instanceof Error ? error.name : 'error';
};

export const ensureJobIndexes = async (db: Db): Promise<void> => {
  const jobs = db.collection(COLLECTIONS.jobs);
  // Excepciones documentadas a «todo índice empieza por tenantId»: la cola es global (un solo consumidor reclama
  // lo vencido de todos los negocios) y `tenantId` es solo un dato del trabajo.
  await jobs.createIndex({ status: 1, runAt: 1 });
  await jobs.createIndex({ activeKey: 1 }, { unique: true, partialFilterExpression: { activeKey: { $exists: true } } });
  await jobs.createIndex({ tenantId: 1, name: 1, createdAt: -1 });
  await jobs.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 });
};

export const createJobSystem = (options: { db: Db; clock: { now(): Date } }): JobSystem => {
  const jobs: Collection<JobDoc> = options.db.collection(COLLECTIONS.jobs);
  const locks: Collection<LockDoc> = options.db.collection(COLLECTIONS.locks);
  const stateCollection: Collection<StateDoc> = options.db.collection(COLLECTIONS.state);
  const runs: Collection<RunDoc> = options.db.collection(COLLECTIONS.runs);
  const recordRun = async (name: string, run: Omit<RunDoc, '_id'>): Promise<void> => {
    try {
      await runs.updateOne({ _id: name }, { $set: run }, { upsert: true });
    } catch {
      // Registrar la corrida nunca debe romper el trabajo.
    }
  };
  const queuedHandlers = new Map<string, QueuedHandler>();
  const scheduledHandlers = new Map<string, ScheduledHandler>();

  const finish = (doc: JobDoc, status: 'done' | 'failed', error: string | null, now: Date) =>
    jobs.updateOne(
      { _id: doc._id },
      {
        $set: {
          status,
          lockedUntil: null,
          lastError: error,
          updatedAt: now,
          purgeAt: new Date(now.getTime() + (status === 'done' ? JOB_POLICY.doneRetentionMs : JOB_POLICY.failedRetentionMs)),
        },
        $unset: { activeKey: '' },
      },
    );

  /** Reclama el siguiente trabajo vencido (en cola, o en ejecución con el bloqueo vencido). */
  const claim = async (now: Date): Promise<JobDoc | null> =>
    jobs.findOneAndUpdate(
      {
        $or: [
          { status: 'queued', runAt: { $lte: now } },
          { status: 'running', lockedUntil: { $lte: now } },
        ],
      },
      {
        $set: { status: 'running', lockedUntil: new Date(now.getTime() + JOB_POLICY.lockMs), updatedAt: now },
        $inc: { attempts: 1 },
      },
      { sort: { runAt: 1 }, returnDocument: 'after' },
    );

  const runOne = async (doc: JobDoc, summary: DueRunSummary): Promise<void> => {
    const now = options.clock.now();
    const handler = queuedHandlers.get(doc.name);
    if (!handler) {
      await finish(doc, 'failed', 'no_handler', now);
      summary.failed += 1;
      return;
    }
    if (doc.attempts > doc.maxAttempts) {
      await finish(doc, 'failed', 'max_attempts', now);
      summary.failed += 1;
      return;
    }
    try {
      await handler({ id: doc._id, name: doc.name, tenantId: doc.tenantId, payload: doc.payload, attempt: doc.attempts });
      await finish(doc, 'done', null, options.clock.now());
      summary.completed += 1;
    } catch (error) {
      const failedAt = options.clock.now();
      const code = errorCodeOf(error);
      if (doc.attempts >= doc.maxAttempts) {
        await finish(doc, 'failed', code, failedAt);
        summary.failed += 1;
      } else {
        await jobs.updateOne(
          { _id: doc._id },
          {
            $set: {
              status: 'queued',
              runAt: new Date(failedAt.getTime() + retryDelayMs(doc.attempts)),
              lockedUntil: null,
              lastError: code,
              updatedAt: failedAt,
            },
          },
        );
        summary.retried += 1;
      }
    }
  };

  return {
    queue: {
      enqueue: async (input) => {
        const now = options.clock.now();
        const doc: JobDoc = {
          _id: newId('job'),
          name: input.name,
          tenantId: input.tenantId ?? null,
          payload: input.payload ?? {},
          status: 'queued',
          runAt: input.runAt ?? now,
          attempts: 0,
          maxAttempts: input.maxAttempts ?? JOB_POLICY.maxAttempts,
          lockedUntil: null,
          lastError: null,
          createdAt: now,
          updatedAt: now,
          ...(input.dedupeKey === undefined ? {} : { activeKey: input.dedupeKey }),
        };
        try {
          await jobs.insertOne(doc);
          return 'queued';
        } catch (error) {
          if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
            return 'duplicate';
          }
          throw error;
        }
      },
    },

    state: {
      get: async (name) => (await stateCollection.findOne({ _id: name }))?.value ?? null,
      set: async (name, value) => {
        await stateCollection.updateOne({ _id: name }, { $set: { value } }, { upsert: true });
      },
    },

    registry: {
      queued: (name, handler) => void queuedHandlers.set(name, handler),
      scheduled: (name, handler) => void scheduledHandlers.set(name, handler),
    },

    runDue: async (limit) => {
      const summary: DueRunSummary = { completed: 0, retried: 0, failed: 0 };
      for (let i = 0; i < limit; i += 1) {
        const doc = await claim(options.clock.now());
        if (!doc) {
          break;
        }
        await runOne(doc, summary);
      }
      return summary;
    },

    scheduledNames: () => [...scheduledHandlers.keys()].sort(),

    lastRuns: async () =>
      (await runs.find({}).toArray()).map(({ _id, ...rest }): ScheduledRunInfo => ({ name: _id, ...rest })),

    queueCounts: async () => ({
      queued: await jobs.countDocuments({ status: 'queued' }),
      running: await jobs.countDocuments({ status: 'running' }),
      failed: await jobs.countDocuments({ status: 'failed' }),
    }),

    runScheduled: async (name, trigger = 'cron') => {
      const handler = scheduledHandlers.get(name);
      if (!handler) {
        return null;
      }
      const now = options.clock.now();
      try {
        // Bloqueo atómico por nombre: con dos instancias o dos disparos del cron solo corre una.
        await locks.findOneAndUpdate(
          { _id: name, lockedUntil: { $lte: now } },
          { $set: { lockedUntil: new Date(now.getTime() + JOB_POLICY.scheduledLockMs) } },
          { upsert: true },
        );
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          await recordRun(name, { lastRunAt: now, status: 'skipped', durationMs: 0, error: null, trigger, summary: {} });
          return { status: 'skipped' };
        }
        throw error;
      }
      const startedAt = Date.now();
      try {
        const result = await handler();
        await recordRun(name, { lastRunAt: now, status: 'completed', durationMs: Date.now() - startedAt, error: null, trigger, summary: { ...result } });
        return { status: 'completed', result };
      } catch (error) {
        await recordRun(name, { lastRunAt: now, status: 'failed', durationMs: Date.now() - startedAt, error: errorCodeOf(error), trigger, summary: {} });
        throw error;
      } finally {
        await locks.updateOne({ _id: name }, { $set: { lockedUntil: new Date(0) } });
      }
    },
  };
};
