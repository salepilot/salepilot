import { CSV_BOM, CSV_MIME } from '../api/orders.constants';
export function sanitizeCsvField(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  let str = String(value);

  // Check if starts with formula characters or control chars
  const dangerousPrefixes = ['=', '+', '-', '@', '\t', '\r'];
  const startsWithDangerous = dangerousPrefixes.some((prefix) => str.startsWith(prefix));

  if (startsWithDangerous) {
    str = `'${str}`;
  }

  // Escape quotes and wrap in quotes if contains comma, quote, or newline
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export function generateCsv<T extends object>(
  data: T[],
  columns: { key: keyof T | string; header: string; getValue?: (row: T) => unknown }[]
): string {
  const headerRow = columns.map((col) => sanitizeCsvField(col.header)).join(',');
  const dataRows = data.map((row) => {
    return columns
      .map((col) => {
        const rawVal = col.getValue ? col.getValue(row) : Reflect.get(row, col.key);
        return sanitizeCsvField(rawVal);
      })
      .join(',');
  });

  return [headerRow, ...dataRows].join('\n');
}

export function downloadCsv(filename: string, csvContent: string) {
  const blob = new Blob([CSV_BOM + csvContent], { type: CSV_MIME });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
