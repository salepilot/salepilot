/** CSV del producto: UTF-8 con BOM, comas y comillas dobles. */

export const parseCsv = (text: string): string[][] => {
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source.charAt(index);
    if (quoted) {
      if (char === '"' && source.charAt(index + 1) === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source.charAt(index + 1) === '\n') index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((candidate) => candidate.some((value) => value.trim() !== ''));
};

export interface CsvRow {
  /** Número de fila en el archivo (la 1 es el encabezado). */
  number: number;
  values: Readonly<Record<string, string>>;
}

export interface CsvTable {
  headers: string[];
  rows: CsvRow[];
}

/** Los encabezados se leen sin distinguir mayúsculas. */
export const toTable = (text: string): CsvTable => {
  const [headerRow = [], ...dataRows] = parseCsv(text);
  const headers = headerRow.map((header) => header.trim().toLowerCase());
  return {
    headers,
    rows: dataRows.map((values, index) => ({
      number: index + 2,
      values: Object.fromEntries(headers.map((header, column) => [header, (values[column] ?? '').trim()])),
    })),
  };
};

const FORMULA_START = /^[=+\-@\t\r]/;
const PHONE = /^\+[1-9]\d{7,14}$/;

/**
 * Neutraliza las fórmulas de hoja de cálculo en los textos. Los números se escriben tal cual, y los teléfonos válidos de
 * una columna de teléfono también.
 */
const cellOf = (value: string | number | boolean | null, isPhone: boolean): string => {
  if (value === null) return '';
  const raw = String(value);
  const safe = typeof value === 'string' && FORMULA_START.test(raw) && !(isPhone && PHONE.test(raw)) ? `'${raw}` : raw;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export type CsvValue = string | number | boolean | null;

export const csvLine = (headers: readonly string[], values: readonly CsvValue[]): string =>
  `${values.map((value, index) => cellOf(value, headers[index]?.includes('phone') === true)).join(',')}\r\n`;

/** Marca de orden de bytes: las hojas de cálculo reconocen así el UTF-8. */
const BOM = String.fromCharCode(0xfeff);

export const csvHeader = (headers: readonly string[]): string => `${BOM}${headers.join(',')}\r\n`;
