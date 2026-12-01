import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';
import { csvLine } from '../domain/csv.js';

type Json = Record<string, unknown>;

describe('importaciones y exportaciones', { timeout: 240_000 }, () => {
  let h: Harness;
  let keySeq = 0;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const key = (): Record<string, string> => ({ 'idempotency-key': `traslado-${++keySeq}` });

  const importCsv = (tenant: TestTenant, entity: string, csv: string, authorized = true): Promise<ApiResult> =>
    h.upload(
      tenant,
      'owner',
      '/imports',
      { name: 'datos.csv', bytes: Buffer.from(csv, 'utf8'), contentType: 'text/csv' },
      { entity, ...(authorized ? { authorizationConfirmed: 'true' } : {}) },
    );

  const confirm = async (tenant: TestTenant, id: unknown): Promise<ApiResult> => {
    const response = await h.api(tenant, 'owner', 'POST', `/imports/${String(id)}/confirm`, undefined, key());
    await h.flushTransfers();
    return response;
  };

  const download = async (url: unknown) => {
    const target = new URL(String(url));
    return h.app.inject({ method: 'GET', url: `${target.pathname}${target.search}` });
  };

  const CONTACTS = ['full_name,phone,tags', 'Ana Ruiz,+573004440001,vip|nueva', 'Luis Paz,+573004440002,', 'Ana repetida,+573004440001,'].join('\n');

  it('los contactos exigen la autorización, validan en seco y no cambian nada hasta confirmar', async () => {
    const tenant = await h.newTenant();
    const refused = await importCsv(tenant, 'contacts', CONTACTS, false);
    expect(refused.status).toBe(422);
    expect(refused.body['code']).toBe('authorization_required');

    const job = await importCsv(tenant, 'contacts', CONTACTS);
    expect(job.status).toBe(202);
    expect(job.body).toMatchObject({ status: 'ready', totalRows: 3, validRows: 2, skippedRows: 1, invalidRows: 0 });
    expect(await h.countDocs('contacts', { tenantId: tenant.tenantId })).toBe(0);

    expect((await confirm(tenant, job.body['id'])).status).toBe(202);
    const done = await h.api(tenant, 'owner', 'GET', `/imports/${String(job.body['id'])}`);
    expect(done.body).toMatchObject({ status: 'completed', appliedRows: 2 });
    expect(await h.countDocs('contacts', { tenantId: tenant.tenantId })).toBe(2);
    expect((await confirm(tenant, job.body['id'])).status).toBe(409);
  });

  it('con errores queda `invalid`, no se confirma y entrega el reporte', async () => {
    const tenant = await h.newTenant();
    const job = await importCsv(tenant, 'contacts', 'full_name,phone\nA,300\n');
    expect(job.body).toMatchObject({ status: 'invalid', invalidRows: 1 });
    const report = await download(job.body['errorReportUrl']);
    expect(report.statusCode).toBe(200);
    expect(report.body).toContain('2,');
    expect((await confirm(tenant, job.body['id'])).status).toBe(409);
    const missing = await importCsv(tenant, 'contacts', 'nombre\nAna\n');
    expect(missing.body).toMatchObject({ status: 'invalid', errors: [{ row: 1 }] });
  });

  it('un pedido histórico recalcula los totales del contacto y no vence ni descuenta inventario', async () => {
    const tenant = await h.newTenant();
    await confirm(tenant, (await importCsv(tenant, 'contacts', 'full_name,phone\nAna Ruiz,+573004440010\n')).body['id']);
    const header =
      'order_number,contact_phone,order_status,payment_status,payment_method,created_at,paid_at,shipping_address_line,shipping_city,shipping_department,item_name,item_quantity,item_unit_price_cop,tax_amount_cop,shipping_cost_cop';
    const row = (number: string, status: string, payment: string, item: string) =>
      `${number},+573004440010,${status},${payment},bank_transfer,2026-01-10,${payment === 'paid' ? '2026-01-11' : ''},Calle 1,Bogotá,Cundinamarca,${item},2,10000,0,5000`;
    const csv = [header, row('H-001', 'delivered', 'paid', 'Camisa'), row('H-001', 'delivered', 'paid', 'Gorra'), row('H-002', 'pending_confirmation', 'pending', 'Media')].join('\n');

    const job = await importCsv(tenant, 'orders', csv);
    expect(job.body).toMatchObject({ status: 'ready', validRows: 3 });
    await confirm(tenant, job.body['id']);

    const orders = await h.api(tenant, 'owner', 'GET', '/orders');
    const list: Json[] = Array.isArray(orders.body['items']) ? orders.body['items'] : [];
    expect(list.find((order) => order['orderNumber'] === 'H-001')).toMatchObject({ totalCop: 45_000, termsAcceptedAt: null });
    const contacts = await h.api(tenant, 'owner', 'GET', '/contacts');
    expect(contacts.body).toMatchObject({ items: [{ totalOrdersCount: 1, totalSpentCop: 45_000 }] });
    expect((await h.runJob('orders-cancel-unpaid')).body['result']).toMatchObject({ cancelled: 0 });

    const reserved = await importCsv(tenant, 'orders', [header, row('PED-000001', 'delivered', 'paid', 'Camisa')].join('\n'));
    expect(reserved.body['status']).toBe('invalid');
  });

  it('la exportación se descarga una sola vez con una dirección firmada', async () => {
    const tenant = await h.newTenant();
    await confirm(tenant, (await importCsv(tenant, 'contacts', 'full_name,phone\n=Ana,+573004440020\n')).body['id']);
    const headers = key();
    const created = await h.api(tenant, 'owner', 'POST', '/exports', { entity: 'contacts' }, headers);
    expect(created.status).toBe(202);
    const repeated = await h.api(tenant, 'owner', 'POST', '/exports', { entity: 'contacts' }, headers);
    expect(repeated.body['id']).toBe(created.body['id']);
    await h.flushTransfers();

    const ready = await h.api(tenant, 'owner', 'GET', `/exports/${String(created.body['id'])}`);
    expect(ready.body).toMatchObject({ status: 'ready', rowCount: 1 });
    const tampered = await download(`${String(ready.body['downloadUrl'])}x`);
    expect(tampered.statusCode).toBe(404);

    const file = await download(ready.body['downloadUrl']);
    expect(file.statusCode).toBe(200);
    // La fórmula se neutraliza y el teléfono válido se conserva.
    expect(file.body).toContain("'=Ana,+573004440020");
    await expect.poll(async () => (await h.api(tenant, 'owner', 'GET', `/exports/${String(created.body['id'])}`)).body['status']).toBe('expired');
    expect((await download(ready.body['downloadUrl'])).statusCode).toBe(404);
    expect((await h.api(tenant, 'agent', 'POST', '/exports', { entity: 'contacts' }, key())).status).toBe(403);
  });

  it('el catálogo importa borradores, omite los que ya existen y exige impuesto para activar', async () => {
    const tenant = await h.newTenant();
    const header = 'title,slug,price_cop,status';
    const job = await importCsv(tenant, 'catalog_products', `${header}\nCamisa,camisa-azul,50000,draft\n`);
    expect(job.body).toMatchObject({ status: 'ready', validRows: 1 });
    await confirm(tenant, job.body['id']);
    const again = await importCsv(tenant, 'catalog_products', `${header}\nCamisa,camisa-azul,50000,draft\n`);
    expect(again.body).toMatchObject({ skippedRows: 1, validRows: 0 });
    const active = await importCsv(tenant, 'catalog_products', `${header}\nGorra,gorra,20000,active\n`);
    expect(active.body['status']).toBe('invalid');
  });

  it('escribe los números tal cual y escapa comas y comillas', () => {
    expect(csvLine(['a', 'b', 'c'], [-5, 'hola, "tú"', '@x'])).toBe('-5,"hola, ""tú""",\'@x\r\n');
  });
});
