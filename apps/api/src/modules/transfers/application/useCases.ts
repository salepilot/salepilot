import { z } from 'zod';
import type { components } from '@salepilot/contract';
import { AppError, idempotencyKeyReused, invalidFile, notFound, planLimitReached, validationFailed } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { csvHeader, csvLine, toTable } from '../domain/csv.js';
import { TRANSFER_LIMITS, type ExportJobRecord, type ImportJobRecord, type TransferEntity } from '../domain/types.js';
import type { ImportRecord, ImportValidation, TransferDeps } from './ports.js';

type ImportView = components['schemas']['ImportJob'];
type ExportView = components['schemas']['ExportJob'];

interface Actor {
  tenantId: string;
  userId: string;
}

const ERROR_HEADERS = ['row', 'message'] as const;
const CSV_CHUNK_BYTES = 400_000;
const recordsSchema = z.array(z.object({ rows: z.number().int().min(0), data: z.unknown() }));

const notReady = (): AppError => new AppError(409, 'conflict', 'El trabajo no está listo para confirmarse o ya se aplicó.');

const requireKey = (key: string | undefined): string => {
  if (!key || key.length > 200) throw validationFailed([{ field: 'Idempotency-Key', error: 'Envía una clave de idempotencia válida.' }]);
  return key;
};

const toImportView = (deps: TransferDeps, job: ImportJobRecord): ImportView => {
  const expiresAt = new Date(job.createdAt.getTime() + TRANSFER_LIMITS.retentionHours * 3_600_000);
  const linkExpiry = new Date(deps.clock.now().getTime() + TRANSFER_LIMITS.downloadMinutes * 60_000);
  return {
    id: job.id,
    entity: job.entity,
    status: job.status,
    createdAt: job.createdAt.toISOString(),
    totalRows: job.totalRows,
    validRows: job.validRows,
    invalidRows: job.invalidRows,
    skippedRows: job.skippedRows,
    appliedRows: job.appliedRows,
    errors: job.errors,
    warnings: job.warnings,
    errorReportUrl:
      job.invalidRows > 0 && expiresAt > deps.clock.now() ? deps.links.urlFor(job.tenantId, job.id, 'errors', linkExpiry) : null,
  };
};

const toExportView = (deps: TransferDeps, job: ExportJobRecord): ExportView => {
  const now = deps.clock.now();
  const expired = job.status === 'ready' && job.expiresAt !== null && job.expiresAt <= now;
  const status = expired ? 'expired' : job.status;
  const linkExpiry = new Date(
    Math.min(now.getTime() + TRANSFER_LIMITS.downloadMinutes * 60_000, job.expiresAt?.getTime() ?? now.getTime()),
  );
  return {
    id: job.id,
    entity: job.entity,
    status,
    rowCount: job.rowCount,
    createdAt: job.createdAt.toISOString(),
    downloadUrl: status === 'ready' ? deps.links.urlFor(job.tenantId, job.id, 'csv', linkExpiry) : null,
    expiresAt: status === 'ready' ? (job.expiresAt?.toISOString() ?? null) : null,
  };
};

const decode = (bytes: Buffer): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw invalidFile('Guarda el archivo como CSV en UTF-8 e inténtalo de nuevo.');
  }
};

const chunksOf = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));

export const createImport = async (
  deps: TransferDeps,
  actor: Actor,
  input: { entity: TransferEntity; bytes: Buffer; authorizationConfirmed: boolean },
): Promise<ImportView> => {
  await deps.gate.requireWritable(actor.tenantId);
  // Ley 1581: sin la declaración de autorización no se reciben datos de personas.
  if (input.entity === 'contacts' && !input.authorizationConfirmed) {
    throw new AppError(422, 'authorization_required', 'Confirma que tienes la autorización de las personas para importar sus datos.');
  }
  const table = toTable(decode(input.bytes));
  if (table.rows.length === 0) throw invalidFile('El archivo no tiene filas de datos.');
  const limit = await deps.gate.limitOf(actor.tenantId, 'import_rows_per_job');
  if (table.rows.length > limit) {
    throw planLimitReached({ metric: 'import_rows_per_job', currentUsage: table.rows.length, planLimit: limit });
  }

  const entity = deps.entities[input.entity];
  const missing = entity.requiredColumns.filter((column) => !table.headers.includes(column));
  const result: ImportValidation =
    missing.length > 0
      ? { records: [], validRows: 0, skippedRows: 0, warnings: [], errors: [{ row: 1, message: `Falta la columna ${missing.join(', ')}.` }] }
      : await entity.validate(actor.tenantId, table);
  const errors = [...result.errors].sort((a, b) => a.row - b.row);
  const now = deps.clock.now();
  const job: ImportJobRecord = {
    kind: 'import',
    id: newId('imp'),
    tenantId: actor.tenantId,
    entity: input.entity,
    status: errors.length > 0 ? 'invalid' : 'ready',
    totalRows: table.rows.length,
    validRows: result.validRows,
    invalidRows: errors.length,
    skippedRows: result.skippedRows,
    appliedRows: null,
    errors: errors.slice(0, TRANSFER_LIMITS.reportedIssues),
    warnings: result.warnings.slice(0, TRANSFER_LIMITS.reportedIssues),
    createdBy: actor.userId,
    authorizationConfirmedAt: input.entity === 'contacts' ? now : null,
    confirmKeyHash: null,
    createdAt: now,
    updatedAt: now,
  };
  if (errors.length > 0) {
    const report = csvHeader(ERROR_HEADERS) + errors.map((issue) => csvLine(ERROR_HEADERS, [issue.row, issue.message])).join('');
    await deps.store.putChunk(actor.tenantId, job.id, 'errors', 0, report, now);
  } else {
    for (const [index, chunk] of chunksOf(result.records, TRANSFER_LIMITS.recordsPerChunk).entries()) {
      await deps.store.putChunk(actor.tenantId, job.id, 'records', index, JSON.stringify(chunk), now);
    }
  }
  await deps.store.insert(job);
  return toImportView(deps, job);
};

/** Aplica fragmento por fragmento. Es repetible: lo ya creado se omite, así se puede retomar tras un corte. */
const runImport = async (deps: TransferDeps, job: ImportJobRecord): Promise<void> => {
  const entity = deps.entities[job.entity];
  let applied = 0;
  try {
    for (let index = 0; ; index += 1) {
      const raw = await deps.store.readChunk(job.tenantId, job.id, 'records', index);
      if (raw === null) {
        if (index === 0 && job.validRows > 0) throw new Error('El contenido de la importación venció.');
        break;
      }
      const records: ImportRecord[] = recordsSchema.parse(JSON.parse(raw)).map((record) => ({ rows: record.rows, data: record.data }));
      for (const record of records) {
        await entity.apply(job.tenantId, job.createdBy, record.data);
        applied += record.rows;
      }
      await entity.afterApply?.(job.tenantId, records.map((record) => record.data));
      await deps.store.save({ ...job, status: 'applying', appliedRows: applied, updatedAt: deps.clock.now() });
    }
    await deps.store.save({ ...job, status: 'completed', appliedRows: applied, updatedAt: deps.clock.now() });
    await deps.store.removeChunks(job.tenantId, job.id, 'records');
  } catch (error) {
    await deps.store.save({ ...job, status: 'failed', appliedRows: applied, updatedAt: deps.clock.now() });
    throw error;
  }
};

const importOf = async (deps: TransferDeps, tenantId: string, id: string): Promise<ImportJobRecord> => {
  const job = await deps.store.find(tenantId, id);
  if (job?.kind !== 'import') throw notFound();
  return job;
};

export const confirmImport = async (deps: TransferDeps, actor: Actor, id: string, key: string | undefined): Promise<ImportView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const keyHash = deps.links.digest(requireKey(key));
  const current = await importOf(deps, actor.tenantId, id);
  if (current.confirmKeyHash === keyHash) return toImportView(deps, current);
  const claimed = await deps.store.claimImport(actor.tenantId, id, keyHash, deps.clock.now());
  if (!claimed) throw notReady();
  deps.schedule(() => runImport(deps, claimed));
  return toImportView(deps, claimed);
};

export const getImport = async (deps: TransferDeps, tenantId: string, id: string): Promise<ImportView> =>
  toImportView(deps, await importOf(deps, tenantId, id));

export const listImports = async (deps: TransferDeps, tenantId: string): Promise<{ items: ImportView[]; nextCursor: null }> => ({
  items: (await deps.store.list(tenantId, 'import', TRANSFER_LIMITS.historySize)).flatMap((job) =>
    job.kind === 'import' ? [toImportView(deps, job)] : [],
  ),
  nextCursor: null,
});

const runExport = async (deps: TransferDeps, job: ExportJobRecord): Promise<void> => {
  const entity = deps.entities[job.entity];
  try {
    await deps.store.removeChunks(job.tenantId, job.id, 'csv');
    await deps.store.save({ ...job, status: 'running', updatedAt: deps.clock.now() });
    let buffer = csvHeader(entity.exportHeaders);
    let part = 0;
    let rows = 0;
    for await (const values of entity.exportRows(job.tenantId, job.filters)) {
      if (rows >= TRANSFER_LIMITS.maxExportRows) break;
      buffer += csvLine(entity.exportHeaders, values);
      rows += 1;
      if (buffer.length >= CSV_CHUNK_BYTES) {
        await deps.store.putChunk(job.tenantId, job.id, 'csv', part, buffer, deps.clock.now());
        await deps.store.save({ ...job, status: 'running', updatedAt: deps.clock.now() });
        part += 1;
        buffer = '';
      }
    }
    if (buffer !== '') await deps.store.putChunk(job.tenantId, job.id, 'csv', part, buffer, deps.clock.now());
    const now = deps.clock.now();
    await deps.store.save({
      ...job,
      status: 'ready',
      rowCount: rows,
      expiresAt: new Date(now.getTime() + TRANSFER_LIMITS.retentionHours * 3_600_000),
      updatedAt: now,
    });
  } catch (error) {
    await deps.store.save({ ...job, status: 'failed', updatedAt: deps.clock.now() });
    throw error;
  }
};

/** Exportar exige un plan vigente: tras la prueba vencida responde 402 `trial_expired`. */
export const createExport = async (
  deps: TransferDeps,
  actor: Actor,
  key: string | undefined,
  input: { entity: TransferEntity; filters?: Record<string, string> | undefined },
): Promise<ExportView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const keyHash = deps.links.digest(requireKey(key));
  const replay = async (): Promise<ExportView | null> => {
    const previous = await deps.store.findExportByKey(actor.tenantId, keyHash);
    if (!previous) return null;
    if (previous.entity !== input.entity) throw idempotencyKeyReused();
    return toExportView(deps, previous);
  };
  const existing = await replay();
  if (existing) return existing;
  const now = deps.clock.now();
  const job: ExportJobRecord = {
    kind: 'export',
    id: newId('exp'),
    tenantId: actor.tenantId,
    entity: input.entity,
    status: 'queued',
    filters: { ...input.filters },
    rowCount: null,
    createdBy: actor.userId,
    keyHash,
    expiresAt: null,
    createdAt: now,
    updatedAt: now,
  };
  if ((await deps.store.insert(job)) === 'exists') {
    const raced = await replay();
    if (raced) return raced;
  }
  deps.schedule(() => runExport(deps, job));
  return toExportView(deps, job);
};

export const getExport = async (deps: TransferDeps, tenantId: string, id: string): Promise<ExportView> => {
  const job = await deps.store.find(tenantId, id);
  if (job?.kind !== 'export') throw notFound();
  return toExportView(deps, job);
};

export const listExports = async (deps: TransferDeps, tenantId: string): Promise<{ items: ExportView[]; nextCursor: null }> => ({
  items: (await deps.store.list(tenantId, 'export', TRANSFER_LIMITS.historySize)).flatMap((job) =>
    job.kind === 'export' ? [toExportView(deps, job)] : [],
  ),
  nextCursor: null,
});

export interface Download {
  fileName: string;
  content: string;
  /** Se llama cuando la descarga terminó bien: el CSV exportado se borra tras la primera. */
  done(): Promise<void>;
}

/** Contenido de un enlace firmado ya verificado; `null` si no existe, no está listo o ya se borró. */
export const readDownload = async (deps: TransferDeps, tenantId: string, id: string, part: 'csv' | 'errors'): Promise<Download | null> => {
  const job = await deps.store.find(tenantId, id);
  if (!job || (part === 'csv') !== (job.kind === 'export')) return null;
  if (job.kind === 'export' && toExportView(deps, job).status !== 'ready') return null;
  const parts: string[] = [];
  for (let index = 0; ; index += 1) {
    const data = await deps.store.readChunk(tenantId, id, part, index);
    if (data === null) break;
    parts.push(data);
  }
  if (parts.length === 0) return null;
  return {
    fileName: part === 'csv' ? `salepilot-${job.entity}.csv` : `salepilot-${job.entity}-errores.csv`,
    content: parts.join(''),
    done: async () => {
      if (job.kind !== 'export') return;
      await deps.store.removeChunks(tenantId, id, 'csv');
      await deps.store.save({ ...job, status: 'expired', updatedAt: deps.clock.now() });
    },
  };
};

/** Trabajo programado: retoma lo que un reinicio dejó a medias. */
export const resumeStuckTransfers = async (deps: TransferDeps, batch: number): Promise<{ resumed: number }> => {
  let resumed = 0;
  while (resumed < batch) {
    const now = deps.clock.now();
    const job = await deps.store.claimStuck(new Date(now.getTime() - TRANSFER_LIMITS.stuckMinutes * 60_000), now);
    if (!job) break;
    resumed += 1;
    // Un fallo ya queda marcado en el trabajo; los demás siguen.
    await (job.kind === 'import' ? runImport(deps, job) : runExport(deps, job)).catch(() => undefined);
  }
  return { resumed };
};
