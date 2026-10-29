import type { components } from '@/shared/api';

type ExportJobDto = components['schemas']['ExportJob'];
type ImportJobDto = components['schemas']['ImportJob'];
export type TransferEntity = components['schemas']['TransferEntity'];

export interface ExportJobViewModel {
  id: string;
  entity: TransferEntity;
  status: ExportJobDto['status'];
  rowCount: number | null;
  createdAt: Date;
  downloadUrl: string | null;
  expiresAt: Date | null;
}

export interface ImportRowError {
  row: number;
  message: string;
}

export interface ImportJobViewModel {
  id: string;
  entity: TransferEntity;
  status: ImportJobDto['status'];
  createdAt: Date;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  skippedRows: number;
  appliedRows: number | null;
  errors: ImportRowError[];
  warnings: ImportRowError[];
  errorReportUrl: string | null;
}

const toDate = (value: string | null | undefined): Date | null => (value ? new Date(value) : null);

export const mapExportJobDto = (dto: ExportJobDto): ExportJobViewModel => ({
  id: dto.id,
  entity: dto.entity,
  status: dto.status,
  rowCount: dto.rowCount ?? null,
  createdAt: new Date(dto.createdAt),
  downloadUrl: dto.downloadUrl ?? null,
  expiresAt: toDate(dto.expiresAt),
});

export const mapImportJobDto = (dto: ImportJobDto): ImportJobViewModel => ({
  id: dto.id,
  entity: dto.entity,
  status: dto.status,
  createdAt: new Date(dto.createdAt),
  totalRows: dto.totalRows,
  validRows: dto.validRows,
  invalidRows: dto.invalidRows,
  skippedRows: dto.skippedRows,
  appliedRows: dto.appliedRows ?? null,
  errors: dto.errors.map(({ row, message }) => ({ row, message })),
  warnings: dto.warnings.map(({ row, message }) => ({ row, message })),
  errorReportUrl: dto.errorReportUrl ?? null,
});
