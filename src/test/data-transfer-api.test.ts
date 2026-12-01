import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError, apiClient, getBaseUrl } from '@/shared/api';
import { db } from '@/mocks/db';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { contactsCsvTemplate, ordersCsvTemplate } from '@/shared/dataTransfer';

const csvFile = (rows: string[]) => ['title,slug,price_cop', ...rows].join('\n');

/** jsdom y el fetch de Node no comparten FormData: el multipart se arma a mano con su límite. */
const createImport = async (csv: string, options: { entity?: string; authorizationConfirmed?: boolean } = {}) => {
  const boundary = 'testboundary';
  const parts = [
    `--${boundary}`,
    'Content-Disposition: form-data; name="entity"',
    '',
    options.entity ?? 'catalog_products',
    `--${boundary}`,
    'Content-Disposition: form-data; name="file"; filename="productos.csv"',
    'Content-Type: text/csv',
    '',
    csv,
  ];
  if (options.authorizationConfirmed !== undefined) {
    parts.push(`--${boundary}`, 'Content-Disposition: form-data; name="authorizationConfirmed"', '', String(options.authorizationConfirmed));
  }
  const body = [...parts, `--${boundary}--`, ''].join('\r\n');
  const response = await fetch(`${getBaseUrl()}/imports`, { method: 'POST', headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` }, body });
  const data = await response.json();
  return { response, data };
};

const confirmImport = (id: string | undefined, key: string) =>
  apiClient.POST('/imports/{id}/confirm', { params: { path: { id: id ?? '' }, header: { 'Idempotency-Key': key } } });

describe('Exportaciones e importaciones (mocks del contrato)', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
  });

  it('exporta en CSV con URL de corta vida y deja el historial solo con metadatos', async () => {
    const { data, response } = await apiClient.POST('/exports', {
      params: { header: { 'Idempotency-Key': 'exp-key-1' } },
      body: { entity: 'orders' },
    });
    expect(response.status).toBe(202);
    expect(data?.status).toBe('ready');
    expect(data?.downloadUrl).toContain('/downloads/transfers/');
    expect(data?.expiresAt).toBeTruthy();
    const history = await apiClient.GET('/exports');
    expect(history.data?.items).toHaveLength(1);
  });

  it('no exporta después de vencer la prueba', async () => {
    updateDevState({ subscriptionStatus: 'trial_expired' });
    await expect(
      apiClient.POST('/exports', { params: { header: { 'Idempotency-Key': 'exp-key-2' } }, body: { entity: 'catalog_products' } }),
    ).rejects.toMatchObject({ status: 402, code: 'trial_expired' });
  });

  it('valida en seco, no aplica nada y solo aplica al confirmar', async () => {
    const created = await createImport(csvFile(['Bolso,bolso-importado,50000', 'Cinturón,cinturon-importado,30000']));
    expect(created.response.status).toBe(202);
    expect(created.data).toMatchObject({ status: 'ready', totalRows: 2, validRows: 2, invalidRows: 0, appliedRows: null });

    const confirmed = await confirmImport(created.data?.id, 'imp-key-1');
    expect(confirmed.data).toMatchObject({ status: 'completed', appliedRows: 2 });
    await expect(confirmImport(created.data?.id, 'imp-key-1')).rejects.toMatchObject({ status: 409 });
  });

  it('el catálogo solo crea productos: omite los existentes con un aviso y no los modifica', async () => {
    const existing = db.products[0];
    expect(existing).toBeDefined();
    const before = db.products.length;
    const created = await createImport(csvFile([`Nombre nuevo,${existing?.slug ?? ''},1000`, 'Bolso,bolso-importado,50000']));
    expect(created.data).toMatchObject({ status: 'ready', validRows: 1, skippedRows: 1, invalidRows: 0 });
    expect(created.data?.warnings?.[0]?.message).toContain('ya existe');

    await confirmImport(created.data?.id, 'imp-key-skip');
    expect(db.products).toHaveLength(before + 1);
    expect(db.products.find((product) => product.slug === existing?.slug)?.name).toBe(existing?.name);
    expect(db.products.find((product) => product.slug === 'bolso-importado')?.status).toBe('draft');
  });

  it('un producto activo no se importa sin IVA definido: se rechaza la fila', async () => {
    const created = await createImport(['title,slug,price_cop,status', 'Bolso,bolso-activo,50000,active'].join('\n'));
    expect(created.data).toMatchObject({ status: 'invalid', invalidRows: 1 });
  });

  it('marca las filas con error y no deja confirmar un archivo inválido', async () => {
    const created = await createImport(csvFile(['Bolso,bolso-importado,50000', 'Cinturón,cinturon-importado,3.5']));
    expect(created.data).toMatchObject({ status: 'invalid', invalidRows: 1 });
    expect(created.data?.errors).toEqual([{ row: 3, message: 'El precio debe ser un entero en pesos, sin decimales.' }]);
    expect(created.data?.errorReportUrl).toContain('/downloads/transfers/');
    await expect(confirmImport(created.data?.id, 'imp-key-2')).rejects.toBeInstanceOf(ApiError);
  });

  it('rechaza archivos que superan el límite de filas del plan', async () => {
    db.billingEntitlements = { ...db.billingEntitlements, limits: { ...db.billingEntitlements.limits, import_rows_per_job: 5000 } };
    const rows = Array.from({ length: 5001 }, (_, index) => `Producto ${index},producto-${index},1000`);
    const created = await createImport(csvFile(rows));
    expect(created.response.status).toBe(402);
    expect(created.data).toMatchObject({ code: 'plan_limit_reached' });
  });
});

const CONTACT_HEADER = 'full_name,phone,email,channel,tags,notes';
const importContacts = (rows: string[], authorizationConfirmed = true) =>
  createImport([CONTACT_HEADER, ...rows].join('\n'), { entity: 'contacts', authorizationConfirmed });

describe('Importar contactos (plantilla y validación)', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
  });

  it('exige la declaración de autorización antes de revisar el archivo', async () => {
    const created = await importContacts(['Ana Pérez,+573001112233,,,,'], false);
    expect(created.response.status).toBe(422);
    expect(created.data).toMatchObject({ code: 'authorization_required' });
    const missing = await createImport([CONTACT_HEADER, 'Ana Pérez,+573001112233,,,,'].join('\n'), { entity: 'contacts' });
    expect(missing.response.status).toBe(422);
  });

  it('acepta filas válidas y solo crea los contactos al confirmar', async () => {
    const before = db.contacts.length;
    const created = await importContacts(['Ana Pérez,+573001112233,ana@ejemplo.co,instagram,vip|frecuente,Prefiere llamada', 'Luis Gómez,+573004445566,,,,']);
    expect(created.data).toMatchObject({ status: 'ready', totalRows: 2, validRows: 2, invalidRows: 0, skippedRows: 0 });
    expect(db.contacts).toHaveLength(before);

    const confirmed = await confirmImport(created.data.id, 'contacts-1');
    expect(confirmed.data).toMatchObject({ status: 'completed', appliedRows: 2 });
    expect(db.contacts).toHaveLength(before + 2);
    expect(db.contacts.find((contact) => contact.phone === '+573001112233')).toMatchObject({ channel: 'instagram', tags: ['vip', 'frecuente'], email: 'ana@ejemplo.co' });
    expect(db.contacts.find((contact) => contact.phone === '+573004445566')?.channel).toBe('whatsapp');
  });

  it('reporta por fila lo que no cumple: teléfono, correo, canal y nombre', async () => {
    const created = await importContacts(['A,3001112233,no-es-correo,telegram,,', 'Ana Pérez,+573001112233,,,,']);
    expect(created.data).toMatchObject({ status: 'invalid', invalidRows: 1, validRows: 1 });
    const message = created.data.errors[0].message as string;
    expect(created.data.errors[0].row).toBe(2);
    expect(message).toMatch(/nombre/i);
    expect(message).toMatch(/tel[eé]fono/i);
    expect(message).toMatch(/correo/i);
    expect(message).toMatch(/canal/i);
    await expect(confirmImport(created.data.id, 'contacts-2')).rejects.toBeInstanceOf(ApiError);
  });

  it('omite con aviso los teléfonos que ya existen o se repiten, sin marcar error', async () => {
    const existing = db.contacts[0]?.phone ?? '';
    const created = await importContacts([`Ana Pérez,${existing},,,,`, 'Luis Gómez,+573004445566,,,,', 'Luis Otro,+573004445566,,,,']);
    expect(created.data).toMatchObject({ status: 'ready', validRows: 1, skippedRows: 2, invalidRows: 0 });
    expect(created.data.warnings).toHaveLength(2);
    expect(created.data.warnings[0].message).toMatch(/ya existe/i);
  });

  it('señala una columna obligatoria ausente en la fila 1', async () => {
    const created = await createImport('full_name,email\nAna,ana@ejemplo.co', { entity: 'contacts', authorizationConfirmed: true });
    expect(created.data).toMatchObject({ status: 'invalid', validRows: 0 });
    expect(created.data.errors[0]).toMatchObject({ row: 1 });
    expect(created.data.errors[0].message).toMatch(/phone/);
  });
});

const ORDER_HEADER =
  'order_number,contact_phone,order_status,payment_status,payment_method,created_at,paid_at,shipping_address_line,shipping_city,shipping_department,shipping_notes,shipping_cost_cop,tax_amount_cop,tracking_number,carrier,item_name,item_quantity,item_unit_price_cop';
const orderRow = (overrides: Partial<Record<string, string>> = {}) => {
  const base: Record<string, string> = {
    order_number: 'HIST-001',
    contact_phone: db.contacts[0]?.phone ?? '',
    order_status: 'delivered',
    payment_status: 'paid',
    payment_method: 'bank_transfer',
    created_at: '2026-01-15',
    paid_at: '2026-01-15',
    shipping_address_line: 'Calle 100 # 15-20',
    shipping_city: 'Bogotá D.C.',
    shipping_department: 'Cundinamarca',
    shipping_notes: '',
    shipping_cost_cop: '12000',
    tax_amount_cop: '0',
    tracking_number: '',
    carrier: '',
    item_name: 'Chaqueta de cuero',
    item_quantity: '2',
    item_unit_price_cop: '100000',
  };
  return ORDER_HEADER.split(',').map((column) => overrides[column] ?? base[column] ?? '').join(',');
};
const importOrders = (rows: string[]) => createImport([ORDER_HEADER, ...rows].join('\n'), { entity: 'orders' });

describe('Importar pedidos históricos (plantilla y validación)', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
  });

  it('agrupa las filas por pedido, calcula los totales y solo crea el pedido al confirmar', async () => {
    const before = db.orders.length;
    const created = await importOrders([orderRow(), orderRow({ item_name: 'Cinturón', item_quantity: '1', item_unit_price_cop: '50000' })]);
    expect(created.data).toMatchObject({ status: 'ready', totalRows: 2, validRows: 2, invalidRows: 0 });
    expect(db.orders).toHaveLength(before);

    await confirmImport(created.data.id, 'orders-1');
    expect(db.orders).toHaveLength(before + 1);
    const order = db.orders.find((candidate) => candidate.orderNumber === 'HIST-001');
    expect(order?.items).toHaveLength(2);
    expect(order).toMatchObject({ subtotalCop: 250000, taxAmountCop: 0, shippingCostCop: 12000, totalCop: 262000, paymentStatus: 'paid' });
  });

  it('recalcula los totales del contacto desde sus pedidos (no los incrementa) y no duplica al reintentar', async () => {
    const contact = db.contacts[0];
    const created = await importOrders([orderRow()]);
    await confirmImport(created.data.id, 'orders-totals');
    const own = db.orders.filter((candidate) => candidate.contactId === contact?.id && candidate.orderStatus !== 'cancelled');
    const expected = { totalOrdersCount: own.length, totalSpentCop: own.reduce((total, candidate) => total + candidate.totalCop, 0) };
    expect(db.contacts.find((candidate) => candidate.id === contact?.id)).toMatchObject(expected);

    await expect(confirmImport(created.data.id, 'orders-totals')).rejects.toBeInstanceOf(ApiError);
    expect(db.contacts.find((candidate) => candidate.id === contact?.id)).toMatchObject(expected);
  });

  it('rechaza un contacto que no existe, estados inválidos y un pago sin fecha', async () => {
    const created = await importOrders([
      orderRow({ order_number: 'HIST-002', contact_phone: '+570000000000' }),
      orderRow({ order_number: 'HIST-003', order_status: 'enviado' }),
      orderRow({ order_number: 'HIST-004', paid_at: '' }),
      orderRow({ order_number: 'HIST-005', item_unit_price_cop: '99.5' }),
    ]);
    expect(created.data).toMatchObject({ status: 'invalid', invalidRows: 4, validRows: 0 });
    const messages = created.data.errors.map((error: { message: string }) => error.message).join(' ');
    expect(messages).toMatch(/contacto no existe/i);
    expect(messages).toMatch(/estado del pedido/i);
    expect(messages).toMatch(/fecha de pago/i);
    expect(messages).toMatch(/sin decimales/i);
  });

  it('exige que las filas de un mismo pedido describan el mismo pedido', async () => {
    const created = await importOrders([orderRow(), orderRow({ shipping_city: 'Medellín', item_name: 'Cinturón' })]);
    expect(created.data.status).toBe('invalid');
    expect(created.data.errors[0].message).toMatch(/no coinciden con la fila 2 \(shipping_city\)/);
  });

  it('no deja que el impuesto supere el valor de los productos', async () => {
    const created = await importOrders([orderRow({ tax_amount_cop: '999999' })]);
    expect(created.data.status).toBe('invalid');
    expect(created.data.errors[0].message).toMatch(/impuesto/i);
  });

  it('omite con aviso un número de pedido que ya existe', async () => {
    const existing = db.orders[0]?.orderNumber ?? '';
    const created = await importOrders([orderRow({ order_number: existing })]);
    expect(created.data).toMatchObject({ status: 'ready', validRows: 0, skippedRows: 1, invalidRows: 0 });
    expect(created.data.warnings[0].message).toMatch(/ya existe/i);
  });

  it('no pide la declaración de autorización (no trae datos personales nuevos)', async () => {
    const created = await importOrders([orderRow()]);
    expect(created.response.status).toBe(202);
  });
});

describe('Plantillas descargables de importación', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
  });

  it('la plantilla de contactos trae todas las columnas que el servidor exige', async () => {
    const created = await createImport(contactsCsvTemplate(), { entity: 'contacts', authorizationConfirmed: true });
    expect(created.data.errors).toEqual([]);
    expect(created.data).toMatchObject({ totalRows: 0, validRows: 0 });
  });

  it('la plantilla de pedidos trae todas las columnas que el servidor exige', async () => {
    const created = await createImport(ordersCsvTemplate(), { entity: 'orders' });
    expect(created.data.errors).toEqual([]);
    expect(created.data).toMatchObject({ totalRows: 0, validRows: 0 });
  });
});
