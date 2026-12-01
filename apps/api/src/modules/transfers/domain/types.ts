import type { components } from '@salepilot/contract';

export type TransferEntity = components['schemas']['TransferEntity'];
export type ImportStatus = components['schemas']['ImportJob']['status'];
export type ExportStatus = components['schemas']['ExportJob']['status'];

export interface RowIssue {
  row: number;
  message: string;
}

export interface ImportJobRecord {
  kind: 'import';
  id: string;
  tenantId: string;
  entity: TransferEntity;
  status: ImportStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  skippedRows: number;
  appliedRows: number | null;
  errors: RowIssue[];
  warnings: RowIssue[];
  createdBy: string;
  /** Ley 1581: quién declaró tener la autorización de las personas, y cuándo. Solo en contactos. */
  authorizationConfirmedAt: Date | null;
  /** Resumen de la clave con la que se confirmó. */
  confirmKeyHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExportJobRecord {
  kind: 'export';
  id: string;
  tenantId: string;
  entity: TransferEntity;
  status: ExportStatus;
  filters: Record<string, string>;
  rowCount: number | null;
  createdBy: string;
  keyHash: string;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type TransferJobRecord = ImportJobRecord | ExportJobRecord;

/** PROPUESTA (ajustable): límites de importaciones y exportaciones. */
export const TRANSFER_LIMITS = {
  maxFileBytes: 5 * 1024 * 1024,
  maxExportRows: 50_000,
  /** Primeros errores y avisos que viajan en el trabajo; el resto va en el reporte descargable. */
  reportedIssues: 50,
  historySize: 50,
  recordsPerChunk: 200,
  /** El contenido (filas por aplicar, CSV generado y reportes) se borra a las 24 horas. */
  retentionHours: 24,
  downloadMinutes: 15,
  /** Un trabajo sin avanzar tanto tiempo se retoma. */
  stuckMinutes: 10,
} as const;
