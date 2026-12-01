import { z } from 'zod';
import type { CsvRow, CsvValue } from '../domain/csv.js';
import type { RowIssue } from '../domain/types.js';
import type { EntityTransfer, ImportRecord } from './ports.js';

const ORDER_STATUSES = ['pending_confirmation', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'returned'] as const;
const PAYMENT_STATUSES = ['pending', 'authorized', 'paid', 'failed', 'expired', 'pay_on_delivery', 'refunded', 'partially_refunded'] as const;
const PAYMENT_METHODS = ['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher'] as const;
const REQUIRED = [
  'order_number', 'contact_phone', 'order_status', 'payment_status', 'payment_method', 'created_at',
  'shipping_address_line', 'shipping_city', 'shipping_department', 'item_name', 'item_quantity', 'item_unit_price_cop',
] as const;
const HEADERS = [
  'order_number', 'contact_phone', 'order_status', 'payment_status', 'payment_method', 'created_at', 'paid_at',
  'shipping_address_line', 'shipping_city', 'shipping_department', 'shipping_notes', 'shipping_cost_cop', 'tax_amount_cop',
  'tracking_number', 'carrier', 'item_name', 'item_quantity', 'item_unit_price_cop',
] as const;
/** Columnas que describen el pedido: deben ser iguales en todas sus filas. */
const ORDER_LEVEL = HEADERS.filter((header) => header !== 'order_number' && !header.startsWith('item_'));
const ORDER_NUMBER = /^[A-Za-z0-9-]{3,30}$/;
/** Formato de los pedidos que genera SalePilot: un número importado así chocaría con una compra futura. */
const RESERVED_NUMBER = /^PED-\d+$/i;
const INTEGER = /^\d{1,12}$/;

const orderSchema = z.object({
  orderNumber: z.string(),
  contactPhone: z.string(),
  orderStatus: z.enum(ORDER_STATUSES),
  paymentStatus: z.enum(PAYMENT_STATUSES),
  paymentMethodKind: z.enum(PAYMENT_METHODS),
  createdAt: z.coerce.date(),
  paidAt: z.coerce.date().nullable(),
  shippingAddress: z.object({ addressLine: z.string(), city: z.string(), department: z.string(), notes: z.string().nullable() }),
  items: z.array(z.object({ name: z.string(), quantity: z.number().int(), unitPriceCop: z.number().int() })),
  shippingCostCop: z.number().int(),
  taxAmountCop: z.number().int(),
  trackingNumber: z.string().nullable(),
  carrier: z.string().nullable(),
});
export type ImportedOrder = z.infer<typeof orderSchema>;

export interface ExportedOrder extends Omit<ImportedOrder, 'items'> {
  items: Array<{ name: string; quantity: number; unitPriceCop: number }>;
}

export interface OrderTransferPort {
  knownContactPhones(tenantId: string, phones: readonly string[]): Promise<ReadonlySet<string>>;
  existingNumbers(tenantId: string, numbers: readonly string[]): Promise<ReadonlySet<string>>;
  /** Guarda un pedido histórico: sin inventario, cobros, mensajes ni bot. `false` si el número ya existía. */
  create(tenantId: string, order: ImportedOrder): Promise<boolean>;
  /** Recalcula completos los totales de los contactos afectados. */
  refreshTotals(tenantId: string, phones: readonly string[]): Promise<void>;
  all(tenantId: string, filters: { status?: string; paymentStatus?: string; contactId?: string; text?: string }): AsyncIterable<ExportedOrder>;
}

const pastDate = (value: string, now: number): Date | null => {
  if (!/^\d{4}-\d{2}-\d{2}([T ].*)?$/.test(value)) return null;
  // Una fecha sin hora es un día de Bogotá.
  const at = Date.parse(value.length === 10 ? `${value}T00:00:00-05:00` : value);
  return Number.isNaN(at) || at > now ? null : new Date(at);
};

export const createOrdersEntity = (port: OrderTransferPort, clock: { now(): Date }): EntityTransfer => ({
  requiredColumns: REQUIRED,

  validate: async (tenantId, table) => {
    const now = clock.now().getTime();
    const phones = [...new Set(table.rows.map((row) => row.values['contact_phone'] ?? ''))];
    const numbers = [...new Set(table.rows.map((row) => row.values['order_number'] ?? ''))];
    const [contacts, existing] = await Promise.all([port.knownContactPhones(tenantId, phones), port.existingNumbers(tenantId, numbers)]);
    const errors: RowIssue[] = [];
    const warnings: RowIssue[] = [];
    const bad = new Set<number>();
    const groups = new Map<string, CsvRow[]>();
    const fail = (row: number, message: string): void => {
      errors.push({ row, message });
      bad.add(row);
    };

    for (const row of table.rows) {
      const value = (column: string): string => row.values[column] ?? '';
      const problems: string[] = [];
      const orderNumber = value('order_number');
      if (!ORDER_NUMBER.test(orderNumber)) problems.push('El número de pedido admite letras, números y guiones (3 a 30 caracteres).');
      if (RESERVED_NUMBER.test(orderNumber)) problems.push('El formato PED-número está reservado para los pedidos de SalePilot; usa otro prefijo.');
      if (!contacts.has(value('contact_phone'))) problems.push('El contacto no existe; impórtalo primero.');
      if (!orderSchema.shape.orderStatus.safeParse(value('order_status')).success) {
        problems.push(`El estado del pedido debe ser uno de: ${ORDER_STATUSES.join(', ')}.`);
      }
      if (!orderSchema.shape.paymentStatus.safeParse(value('payment_status')).success) {
        problems.push(`El estado del pago debe ser uno de: ${PAYMENT_STATUSES.join(', ')}.`);
      }
      if (!orderSchema.shape.paymentMethodKind.safeParse(value('payment_method')).success) {
        problems.push(`El medio de pago debe ser uno de: ${PAYMENT_METHODS.join(', ')}.`);
      }
      if (!pastDate(value('created_at'), now)) problems.push('La fecha de creación debe ser una fecha pasada (AAAA-MM-DD o ISO 8601).');
      if (value('payment_status') === 'paid' && !value('paid_at')) problems.push('Un pedido pagado necesita la fecha de pago.');
      if (value('paid_at') && !pastDate(value('paid_at'), now)) problems.push('La fecha de pago debe ser una fecha pasada.');
      for (const column of ['shipping_address_line', 'shipping_city', 'shipping_department']) {
        if (!value(column) || value(column).length > 200) problems.push(`Revisa ${column}.`);
      }
      if (!value('item_name') || value('item_name').length > 180) problems.push('El producto necesita un nombre de hasta 180 caracteres.');
      if (!INTEGER.test(value('item_quantity')) || Number(value('item_quantity')) < 1) problems.push('La cantidad debe ser un entero mayor que 0.');
      if (!INTEGER.test(value('item_unit_price_cop'))) problems.push('El precio unitario debe ser un entero en pesos, sin decimales.');
      for (const column of ['shipping_cost_cop', 'tax_amount_cop']) {
        if (value(column) && !INTEGER.test(value(column))) problems.push(`${column} debe ser un entero en pesos, sin decimales.`);
      }
      if (problems.length > 0) fail(row.number, problems.join(' '));
      groups.set(orderNumber, [...(groups.get(orderNumber) ?? []), row]);
    }

    for (const [orderNumber, rows] of groups) {
      const [first, ...rest] = rows;
      if (!first) continue;
      for (const other of rest) {
        const differs = ORDER_LEVEL.find((column) => (other.values[column] ?? '') !== (first.values[column] ?? ''));
        if (differs && !bad.has(other.number)) {
          fail(other.number, `Los datos del pedido ${orderNumber} no coinciden con la fila ${first.number} (${differs}).`);
        }
      }
    }

    const records: ImportRecord[] = [];
    let validRows = 0;
    let skippedRows = 0;
    for (const [orderNumber, rows] of groups) {
      const first = rows[0];
      if (!first || rows.some((row) => bad.has(row.number))) continue;
      if (existing.has(orderNumber)) {
        skippedRows += rows.length;
        warnings.push({ row: first.number, message: `El pedido ${orderNumber} ya existe; se omite.` });
        continue;
      }
      const value = (column: string): string => first.values[column] ?? '';
      const items = rows.map((row) => ({
        name: row.values['item_name'] ?? '',
        quantity: Number(row.values['item_quantity']),
        unitPriceCop: Number(row.values['item_unit_price_cop']),
      }));
      const itemsTotal = items.reduce((total, item) => total + item.quantity * item.unitPriceCop, 0);
      const taxAmountCop = Number(value('tax_amount_cop') || 0);
      if (!Number.isSafeInteger(itemsTotal)) {
        fail(first.number, 'El valor del pedido es demasiado grande.');
        continue;
      }
      if (taxAmountCop > itemsTotal) {
        fail(first.number, 'El impuesto no puede superar el valor de los productos.');
        continue;
      }
      const order = orderSchema.parse({
        orderNumber,
        contactPhone: value('contact_phone'),
        orderStatus: value('order_status'),
        paymentStatus: value('payment_status'),
        paymentMethodKind: value('payment_method'),
        createdAt: pastDate(value('created_at'), now),
        paidAt: value('paid_at') ? pastDate(value('paid_at'), now) : null,
        shippingAddress: {
          addressLine: value('shipping_address_line'),
          city: value('shipping_city'),
          department: value('shipping_department'),
          notes: value('shipping_notes') || null,
        },
        items,
        shippingCostCop: Number(value('shipping_cost_cop') || 0),
        taxAmountCop,
        trackingNumber: value('tracking_number') || null,
        carrier: value('carrier') || null,
      });
      validRows += rows.length;
      records.push({ rows: rows.length, data: order });
    }
    return { records, validRows, skippedRows, errors, warnings };
  },

  apply: (tenantId, _userId, data) => port.create(tenantId, orderSchema.parse(data)),

  afterApply: (tenantId, records) =>
    port.refreshTotals(tenantId, [...new Set(records.map((record) => orderSchema.parse(record).contactPhone))]),

  exportHeaders: HEADERS,
  exportRows: async function* (tenantId, filters): AsyncIterable<CsvValue[]> {
    const status = filters['status'] ?? filters['orderStatus'];
    const query = {
      ...(status ? { status } : {}),
      ...(filters['paymentStatus'] ? { paymentStatus: filters['paymentStatus'] } : {}),
      ...(filters['contactId'] ? { contactId: filters['contactId'] } : {}),
      ...(filters['q'] ? { text: filters['q'] } : {}),
    };
    for await (const order of port.all(tenantId, query)) {
      for (const item of order.items) {
        yield [
          order.orderNumber, order.contactPhone, order.orderStatus, order.paymentStatus, order.paymentMethodKind,
          order.createdAt.toISOString(), order.paidAt?.toISOString() ?? null, order.shippingAddress.addressLine,
          order.shippingAddress.city, order.shippingAddress.department, order.shippingAddress.notes, order.shippingCostCop,
          order.taxAmountCop, order.trackingNumber, order.carrier, item.name, item.quantity, item.unitPriceCop,
        ];
      }
    }
  },
});
