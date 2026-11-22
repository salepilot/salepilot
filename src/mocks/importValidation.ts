// Mock del servidor: encabezados del CSV y mensajes de validación (la regla de textos literales ya está desactivada para src/mocks).
import type { components } from '@/shared/api';
import { roundMoney } from '@/shared/commerce/money';
import { db } from './db';

type Contact = components['schemas']['Contact'];
type Order = components['schemas']['Order'];

export interface ImportRowIssue {
  row: number;
  message: string;
}

export interface ImportValidation {
  totalRows: number;
  validRows: number;
  skippedRows: number;
  errors: ImportRowIssue[];
  warnings: ImportRowIssue[];
  /** Aplica los cambios (solo al confirmar) y devuelve cuántas filas se aplicaron. */
  apply: () => number;
}

/** Lector de CSV mínimo (comillas, comas y saltos de línea dentro de comillas). */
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

interface Table {
  headers: string[];
  rows: { number: number; values: Record<string, string> }[];
}

const toTable = (text: string): Table => {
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

const missingColumns = (table: Table, required: readonly string[]): string[] => required.filter((column) => !table.headers.includes(column));

const emptyResult = (totalRows: number, errors: ImportRowIssue[]): ImportValidation => ({
  totalRows,
  validRows: 0,
  skippedRows: 0,
  errors,
  warnings: [],
  apply: () => 0,
});

const E164 = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTEGER = /^\d+$/;
/** Monto en pesos del CSV: dígitos con punto decimal opcional (hasta 2 decimales); la coma separa columnas. */
const MONEY = /^[0-9]+([.][0-9]{1,2})?$/;

export const CONTACT_CHANNELS = ['whatsapp', 'instagram', 'messenger', 'webchat'] as const;
const CONTACT_REQUIRED = ['full_name', 'phone'] as const;

/** Contactos: nombre y teléfono obligatorios; un teléfono que ya existe se omite con un aviso. */
export const validateContactsCsv = (text: string): ImportValidation => {
  const table = toTable(text);
  const missing = missingColumns(table, CONTACT_REQUIRED);
  if (missing.length > 0) return emptyResult(table.rows.length, [{ row: 1, message: `Falta la columna ${missing.join(', ')}.` }]);

  const knownPhones = new Set(db.contacts.map((contact) => contact.phone));
  const seen = new Set<string>();
  const errors: ImportRowIssue[] = [];
  const warnings: ImportRowIssue[] = [];
  const toCreate: Contact[] = [];

  for (const { number, values } of table.rows) {
    const problems: string[] = [];
    const fullName = values.full_name ?? '';
    const phone = values.phone ?? '';
    const email = values.email ?? '';
    const channel = (values.channel ?? '') || 'whatsapp';
    const tags = (values.tags ?? '').split('|').map((tag) => tag.trim()).filter(Boolean);
    const notes = values.notes ?? '';
    if (fullName.length < 2 || fullName.length > 120) problems.push('El nombre debe tener entre 2 y 120 caracteres.');
    if (!E164.test(phone)) problems.push('El teléfono debe ir con código de país, por ejemplo +573001234567.');
    if (email && !EMAIL.test(email)) problems.push('El correo no es válido.');
    if (!CONTACT_CHANNELS.some((allowed) => allowed === channel)) problems.push(`El canal debe ser uno de: ${CONTACT_CHANNELS.join(', ')}.`);
    if (tags.length > 10 || tags.some((tag) => tag.length > 30)) problems.push('Máximo 10 etiquetas de hasta 30 caracteres, separadas por |.');
    if (notes.length > 500) problems.push('Las notas admiten hasta 500 caracteres.');
    if (problems.length > 0) {
      errors.push({ row: number, message: problems.join(' ') });
      continue;
    }
    if (knownPhones.has(phone) || seen.has(phone)) {
      warnings.push({ row: number, message: 'Ya existe un contacto con este teléfono; se omite.' });
      continue;
    }
    seen.add(phone);
    toCreate.push({
      id: `con_imp_${Date.now()}_${number}`,
      fullName,
      phone,
      email: email || null,
      channel,
      tags,
      notes: notes || null,
      totalOrdersCount: 0,
      totalSpentCop: 0,
      createdAt: new Date().toISOString(),
    });
  }

  return {
    totalRows: table.rows.length,
    validRows: toCreate.length,
    skippedRows: warnings.length,
    errors,
    warnings,
    apply: () => {
      db.contacts = [...toCreate, ...db.contacts];
      return toCreate.length;
    },
  };
};

/**
 * Los totales del contacto se recalculan desde sus pedidos (nunca se incrementan): repetir la operación
 * da el mismo resultado. El mock usa la regla simplificada de sus fixtures (todo pedido no cancelado);
 * la regla real del servidor está en docs/backend/decisiones.md (sección 5C).
 */
const withRecomputedTotals = (contact: Contact): Contact => {
  const own = db.orders.filter((order) => order.contactId === contact.id && order.orderStatus !== 'cancelled');
  return { ...contact, totalOrdersCount: own.length, totalSpentCop: own.reduce((total, order) => total + order.totalCop, 0) };
};

const ORDER_STATUSES: readonly Order['orderStatus'][] = ['pending_confirmation', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'returned'];
const PAYMENT_STATUSES: readonly Order['paymentStatus'][] = ['pending', 'authorized', 'paid', 'failed', 'expired', 'pay_on_delivery', 'refunded', 'partially_refunded'];
const PAYMENT_METHODS: readonly Order['paymentMethodKind'][] = ['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher'];
const ORDER_REQUIRED = [
  'order_number', 'contact_phone', 'order_status', 'payment_status', 'payment_method', 'created_at',
  'shipping_address_line', 'shipping_city', 'shipping_department', 'item_name', 'item_quantity', 'item_unit_price_cop',
] as const;
/** Columnas que describen el pedido: deben ser iguales en todas las filas del mismo pedido. */
const ORDER_LEVEL = [
  'contact_phone', 'order_status', 'payment_status', 'payment_method', 'created_at', 'paid_at', 'shipping_address_line',
  'shipping_city', 'shipping_department', 'shipping_notes', 'shipping_cost_cop', 'tax_amount_cop', 'tracking_number', 'carrier',
] as const;
const ORDER_NUMBER = /^[A-Za-z0-9-]{3,30}$/;

const oneOf = <T extends string>(allowed: readonly T[], value: string): T | undefined => allowed.find((candidate) => candidate === value);
const validDate = (value: string): boolean => !Number.isNaN(Date.parse(value)) && Date.parse(value) <= Date.now();

/**
 * Pedidos históricos: una fila por producto, agrupadas por número de pedido. No descuentan inventario,
 * no cobran, no envían mensajes ni activan al bot. El contacto debe existir (se identifica por teléfono).
 */
export const validateOrdersCsv = (text: string): ImportValidation => {
  const table = toTable(text);
  const missing = missingColumns(table, ORDER_REQUIRED);
  if (missing.length > 0) return emptyResult(table.rows.length, [{ row: 1, message: `Falta la columna ${missing.join(', ')}.` }]);

  const contactsByPhone = new Map(db.contacts.map((contact) => [contact.phone, contact]));
  const existingNumbers = new Set(db.orders.map((order) => order.orderNumber));
  const errors: ImportRowIssue[] = [];
  const warnings: ImportRowIssue[] = [];
  const badRows = new Set<number>();
  const groups = new Map<string, { number: number; values: Record<string, string> }[]>();

  const fail = (row: number, message: string) => {
    errors.push({ row, message });
    badRows.add(row);
  };

  for (const row of table.rows) {
    const { number, values } = row;
    const orderNumber = values.order_number ?? '';
    const problems: string[] = [];
    if (!ORDER_NUMBER.test(orderNumber)) problems.push('El número de pedido admite letras, números y guiones (3 a 30 caracteres).');
    if (!contactsByPhone.has(values.contact_phone ?? '')) problems.push('El contacto no existe; impórtalo primero.');
    if (!oneOf(ORDER_STATUSES, values.order_status ?? '')) problems.push(`El estado del pedido debe ser uno de: ${ORDER_STATUSES.join(', ')}.`);
    if (!oneOf(PAYMENT_STATUSES, values.payment_status ?? '')) problems.push(`El estado del pago debe ser uno de: ${PAYMENT_STATUSES.join(', ')}.`);
    if (!oneOf(PAYMENT_METHODS, values.payment_method ?? '')) problems.push(`El medio de pago debe ser uno de: ${PAYMENT_METHODS.join(', ')}.`);
    if (!validDate(values.created_at ?? '')) problems.push('La fecha de creación debe ser una fecha pasada (AAAA-MM-DD o ISO 8601).');
    if (values.payment_status === 'paid' && !validDate(values.paid_at ?? '')) problems.push('Un pedido pagado necesita la fecha de pago.');
    if (values.paid_at && !validDate(values.paid_at)) problems.push('La fecha de pago debe ser una fecha pasada.');
    for (const column of ['shipping_address_line', 'shipping_city', 'shipping_department'] as const) {
      if (!values[column]) problems.push(`Falta ${column}.`);
    }
    if (!values.item_name || values.item_name.length > 180) problems.push('El producto necesita un nombre de hasta 180 caracteres.');
    if (!INTEGER.test(values.item_quantity ?? '') || Number(values.item_quantity) < 1) problems.push('La cantidad debe ser un entero mayor que 0.');
    if (!MONEY.test(values.item_unit_price_cop ?? '')) problems.push('El precio unitario debe ser un monto en pesos con hasta 2 decimales (punto decimal).');
    for (const column of ['shipping_cost_cop', 'tax_amount_cop'] as const) {
      if (values[column] && !MONEY.test(values[column] ?? '')) problems.push(`${column} debe ser un monto en pesos con hasta 2 decimales (punto decimal).`);
    }
    if (problems.length > 0) fail(number, problems.join(' '));
    const group = groups.get(orderNumber) ?? [];
    group.push(row);
    groups.set(orderNumber, group);
  }

  // Todas las filas de un pedido describen el mismo pedido.
  for (const [orderNumber, rows] of groups) {
    const [first, ...rest] = rows;
    if (!first) continue;
    for (const other of rest) {
      const differs = ORDER_LEVEL.find((column) => (other.values[column] ?? '') !== (first.values[column] ?? ''));
      if (differs && !badRows.has(other.number)) fail(other.number, `Los datos del pedido ${orderNumber} no coinciden con la fila ${first.number} (${differs}).`);
    }
  }

  const orders: Order[] = [];
  let skipped = 0;
  for (const [orderNumber, rows] of groups) {
    if (rows.some((row) => badRows.has(row.number))) continue;
    if (existingNumbers.has(orderNumber)) {
      skipped += rows.length;
      warnings.push({ row: rows[0]?.number ?? 0, message: `El pedido ${orderNumber} ya existe; se omite.` });
      continue;
    }
    const first = rows[0]?.values ?? {};
    const contact = contactsByPhone.get(first.contact_phone ?? '');
    if (!contact) continue;
    const items = rows.map((row, index) => {
      const quantity = Number(row.values.item_quantity);
      const unitPriceCop = Number(row.values.item_unit_price_cop);
      return { id: `imp_item_${orderNumber}_${index + 1}`, name: row.values.item_name ?? '', quantity, unitPriceCop, totalPriceCop: roundMoney(quantity * unitPriceCop) };
    });
    const itemsTotal = roundMoney(items.reduce((total, item) => total + item.totalPriceCop, 0));
    const taxAmountCop = Number(first.tax_amount_cop || 0);
    const shippingCostCop = Number(first.shipping_cost_cop || 0);
    if (taxAmountCop > itemsTotal) {
      fail(rows[0]?.number ?? 0, 'El impuesto no puede superar el valor de los productos.');
      continue;
    }
    const orderStatus = oneOf(ORDER_STATUSES, first.order_status ?? '');
    const paymentStatus = oneOf(PAYMENT_STATUSES, first.payment_status ?? '');
    const paymentMethodKind = oneOf(PAYMENT_METHODS, first.payment_method ?? '');
    if (!orderStatus || !paymentStatus || !paymentMethodKind) continue;
    orders.push({
      id: `ord_imp_${orderNumber}`,
      orderNumber,
      contactId: contact.id,
      contactName: contact.fullName,
      contactPhone: contact.phone,
      orderStatus,
      paymentStatus,
      items,
      subtotalCop: roundMoney(itemsTotal - taxAmountCop),
      taxAmountCop,
      shippingCostCop,
      totalCop: roundMoney(itemsTotal + shippingCostCop),
      shippingAddress: {
        addressLine: first.shipping_address_line ?? '',
        city: first.shipping_city ?? '',
        department: first.shipping_department ?? '',
        notes: first.shipping_notes || null,
      },
      paymentMethodKind,
      trackingNumber: first.tracking_number || null,
      carrier: first.carrier || null,
      createdAt: new Date(first.created_at ?? '').toISOString(),
      paidAt: first.paid_at ? new Date(first.paid_at).toISOString() : null,
    });
  }

  const validRows = table.rows.filter((row) => !badRows.has(row.number)).length - skipped;
  return {
    totalRows: table.rows.length,
    validRows,
    skippedRows: skipped,
    errors,
    warnings,
    apply: () => {
      db.orders = [...orders, ...db.orders];
      const touched = new Set(orders.map((order) => order.contactId));
      db.contacts = db.contacts.map((contact) => (touched.has(contact.id) ? withRecomputedTotals(contact) : contact));
      return validRows;
    },
  };
};
