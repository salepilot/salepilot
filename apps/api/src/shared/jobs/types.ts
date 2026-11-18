/**
 * Trabajos en segundo plano. Dos formas, ambas sobre Mongo (decisión 20: sin Redis hasta que la cola sature):
 *  - **En cola** (`queued`): trabajos con fecha, reintentos con espera creciente y clave de deduplicación; los usarán
 *    los cobros de suscripciones, los recordatorios y los envíos que no deben perderse.
 *  - **Programados** (`scheduled`): tareas periódicas (limpieza, verificación diaria) que dispara el cron de Railway
 *    con `POST /internal/jobs/:name`. Un bloqueo evita que dos instancias corran la misma a la vez.
 */
export type JobPayload = Readonly<Record<string, string | number | boolean | null>>;

export interface QueuedJob {
  id: string;
  name: string;
  tenantId: string | null;
  payload: JobPayload;
  /** Número de intento que se está ejecutando, desde 1. */
  attempt: number;
}

export type QueuedHandler = (job: QueuedJob) => Promise<void>;

export type ScheduledSummary = Readonly<Record<string, string | number | boolean>>;

export type ScheduledHandler = () => Promise<ScheduledSummary>;

export interface EnqueueInput {
  name: string;
  tenantId?: string | null;
  payload?: JobPayload;
  /** Desde cuándo puede ejecutarse; por defecto, ya. */
  runAt?: Date;
  maxAttempts?: number;
  /** Mientras exista un trabajo vigente con esta clave (en cola o ejecutándose) no se crea otro igual. */
  dedupeKey?: string;
}

export interface JobQueue {
  enqueue(input: EnqueueInput): Promise<'queued' | 'duplicate'>;
}

/** Estado pequeño que un trabajo programado conserva entre corridas (por ejemplo, el cursor de un recorrido). */
export interface JobState {
  get(name: string): Promise<string | null>;
  set(name: string, value: string | null): Promise<void>;
}

export interface JobRegistry {
  queued(name: string, handler: QueuedHandler): void;
  scheduled(name: string, handler: ScheduledHandler): void;
}

export interface DueRunSummary {
  completed: number;
  retried: number;
  failed: number;
}

export interface JobSystem {
  queue: JobQueue;
  state: JobState;
  registry: JobRegistry;
  /** Ejecuta hasta `limit` trabajos en cola ya vencidos. */
  runDue(limit: number): Promise<DueRunSummary>;
  /** `null` si el trabajo programado no existe; `skipped` si ya hay una corrida en curso. */
  runScheduled(name: string): Promise<{ status: 'completed'; result: ScheduledSummary } | { status: 'skipped' } | null>;
}
