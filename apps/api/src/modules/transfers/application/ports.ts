import type { CsvTable, CsvValue } from '../domain/csv.js';
import type { ExportJobRecord, ImportJobRecord, RowIssue, TransferEntity, TransferJobRecord } from '../domain/types.js';

export type ChunkPart = 'records' | 'csv' | 'errors';

export interface TransferStore {
  /** `exists` si ya hay una exportación del negocio con esa clave de idempotencia. */
  insert(job: TransferJobRecord): Promise<'created' | 'exists'>;
  find(tenantId: string, id: string): Promise<TransferJobRecord | null>;
  findExportByKey(tenantId: string, keyHash: string): Promise<ExportJobRecord | null>;
  list(tenantId: string, kind: TransferJobRecord['kind'], limit: number): Promise<TransferJobRecord[]>;
  save(job: TransferJobRecord): Promise<void>;
  /** Pasa una importación validada a `applying` una sola vez; `null` si ya no estaba lista. */
  claimImport(tenantId: string, id: string, confirmKeyHash: string, now: Date): Promise<ImportJobRecord | null>;
  /** Toma un trabajo detenido (sin avanzar desde `before`) para retomarlo; `null` si otra instancia lo tomó. */
  claimStuck(before: Date, now: Date): Promise<TransferJobRecord | null>;
  putChunk(tenantId: string, jobId: string, part: ChunkPart, index: number, data: string, now: Date): Promise<void>;
  /** Los fragmentos en orden; vacío si ya se borraron. */
  readChunk(tenantId: string, jobId: string, part: ChunkPart, index: number): Promise<string | null>;
  removeChunks(tenantId: string, jobId: string, part: ChunkPart): Promise<void>;
}

/** Una unidad que se aplica junta (un contacto, un pedido o un producto) y las filas del archivo que ocupa. */
export interface ImportRecord {
  rows: number;
  data: unknown;
}

export interface ImportValidation {
  records: ImportRecord[];
  validRows: number;
  skippedRows: number;
  errors: RowIssue[];
  warnings: RowIssue[];
}

/** Lo que cada entidad aporta al motor común. */
export interface EntityTransfer {
  requiredColumns: readonly string[];
  /** Validación en seco: no cambia datos. */
  validate(tenantId: string, table: CsvTable): Promise<ImportValidation>;
  /** Aplica un registro ya validado. `false` si se omitió porque ya existía (aplicar es repetible). */
  apply(tenantId: string, userId: string, data: unknown): Promise<boolean>;
  /** Se llama al terminar cada fragmento (por ejemplo, para recalcular totales). */
  afterApply?(tenantId: string, records: readonly unknown[]): Promise<void>;
  exportHeaders: readonly string[];
  exportRows(tenantId: string, filters: Readonly<Record<string, string>>): AsyncIterable<CsvValue[]>;
}

export interface TransferDeps {
  store: TransferStore;
  entities: Readonly<Record<TransferEntity, EntityTransfer>>;
  gate: {
    requireWritable(tenantId: string): Promise<void>;
    limitOf(tenantId: string, key: 'import_rows_per_job'): Promise<number>;
  };
  links: {
    /** Dirección firmada y temporal para descargar un contenido. */
    urlFor(tenantId: string, jobId: string, part: ChunkPart, expiresAt: Date): string;
    digest(value: string): string;
  };
  /** Ejecuta el trabajo en segundo plano (las pruebas lo controlan). */
  schedule(task: () => Promise<void>): void;
  clock: { now(): Date };
}
