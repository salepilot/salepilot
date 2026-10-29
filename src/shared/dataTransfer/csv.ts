/* eslint-disable i18next/no-literal-string -- CSV prefixes, MIME y BOM son identificadores del formato. */

/** Un solo formato de intercambio: CSV UTF-8 con BOM para que Excel lea bien los acentos. */
export const CSV_BOM = '﻿';
export const CSV_MIME = 'text/csv;charset=utf-8;';

/**
 * `text`: cualquier texto; si empieza como fórmula se neutraliza.
 * `phone`: teléfonos como +573001234567; solo se aceptan sin neutralizar si son dígitos, espacios, paréntesis o guiones.
 */
export type CsvCellKind = 'text' | 'phone';

const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];
const PHONE_PATTERN = /^\+?[\d\s()-]+$/;

/** Los números reales (precios, cantidades, negativos) nunca son fórmulas: se escriben tal cual. */
export function sanitizeCsvField(value: unknown, kind: CsvCellKind = 'text'): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return String(value);

  let str = String(value);
  const isSafePhone = kind === 'phone' && PHONE_PATTERN.test(str);
  if (!isSafePhone && FORMULA_PREFIXES.some((prefix) => str.startsWith(prefix))) {
    str = `'${str}`;
  }

  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvColumn<T> {
  key: keyof T | string;
  header: string;
  kind?: CsvCellKind;
  getValue?: (row: T) => unknown;
}

export function generateCsv<T extends object>(data: T[], columns: CsvColumn<T>[]): string {
  const headerRow = columns.map((col) => sanitizeCsvField(col.header)).join(',');
  const dataRows = data.map((row) =>
    columns.map((col) => sanitizeCsvField(col.getValue ? col.getValue(row) : Reflect.get(row, col.key), col.kind)).join(','),
  );
  return [headerRow, ...dataRows].join('\n');
}

/** Descarga un CSV en el navegador. No duplica el BOM si el servidor ya lo trae. */
export function downloadCsv(filename: string, csvContent: string): void {
  const body = csvContent.startsWith(CSV_BOM) ? csvContent : CSV_BOM + csvContent;
  const url = URL.createObjectURL(new Blob([body], { type: CSV_MIME }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
