import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectWompi, startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';

describe('incidentes de pago (API completa, Wompi simulado)', { timeout: 180_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  beforeEach(() => {
    h.sim.reset();
  });

  const connected = async (): Promise<TestTenant> => {
    const tenant = await h.newTenant();
    expect((await connectWompi(h, tenant)).status).toBe(200);
    return tenant;
  };

  const linkFor = async (tenant: TestTenant, orderId: string) => {
    const response = await h.api(tenant, 'owner', 'POST', `/orders/${orderId}/payment-link`);
    expect(response.status).toBe(201);
    const url = new URL(String(response.body['url']));
    return { reference: url.searchParams.get('reference') ?? '', amountCents: Number(url.searchParams.get('amount-in-cents')) };
  };

  const approve = async (tenant: TestTenant, transactionId: string, reference: string, amountCents: number) => {
    h.sim.transactions.set(transactionId, { status: 'APPROVED', reference, amountCents, currency: 'COP' });
    return h.webhook(tenant.tenantId, { transactionId, status: 'APPROVED', reference, amountCents });
  };

  const orderDoc = (id: string) => h.docById('orders', id);
  const incidentDocs = (tenantId: string) => h.mongo.db.collection('payment_incidents').find({ tenantId }).toArray();
  const listIncidents = (tenant: TestTenant, query = '') => h.api(tenant, 'owner', 'GET', `/payments/incidents${query}`);
  const itemsOf = (body: Record<string, unknown>): Array<Record<string, unknown>> => {
    const items = body['items'];
    return Array.isArray(items) ? items.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null) : [];
  };

  /** Pedido cancelado que luego se paga con un enlace que seguía vigente en la pasarela. */
  const paidOnCancelled = async (tenant: TestTenant) => {
    const order = await h.seedOrder(tenant.tenantId);
    const link = await linkFor(tenant, order.id);
    const cancelled = await h.api(tenant, 'owner', 'PATCH', `/orders/${order.id}/status`, { orderStatus: 'cancelled', fromStatus: 'pending_confirmation', cancelReason: 'Prueba' });
    expect(cancelled.status).toBe(200);
    const transactionId = `trx_pc_${order.orderNumber}`;
    await approve(tenant, transactionId, link.reference, link.amountCents);
    return { order, transactionId, ...link };
  };

  /** Segundo pago aprobado de un pedido ya pagado con otra referencia. */
  const duplicatePayment = async (tenant: TestTenant) => {
    const order = await h.seedOrder(tenant.tenantId);
    const first = await linkFor(tenant, order.id);
    h.clock.advanceMinutes(24 * 60 + 1);
    await h.runJob('payments-expire-attempts');
    const second = await linkFor(tenant, order.id);
    await approve(tenant, `trx_a_${order.orderNumber}`, first.reference, first.amountCents);
    const secondTx = `trx_b_${order.orderNumber}`;
    await approve(tenant, secondTx, second.reference, second.amountCents);
    return { order, secondTx, second };
  };

  it('paid_on_cancelled: el pedido queda pagado y cancelado, sale en paymentAlert y no cuenta en los totales', async () => {
    const tenant = await connected();
    const { order } = await paidOnCancelled(tenant);
    expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'paid', orderStatus: 'cancelled' });
    expect((await incidentDocs(tenant.tenantId)).map((incident) => incident['kind'])).toEqual(['paid_on_cancelled']);
    const detail = await h.api(tenant, 'owner', 'GET', `/orders/${order.id}`);
    expect(detail.body['paymentAlert']).toBe('paid_on_cancelled');
    const contact = await h.docById('contacts', order.contactId);
    expect(contact).toMatchObject({ totalOrdersCount: 0, totalSpentCop: 0 });
  });

  it('duplicate_payment: el pedido no cambia, queda el incidente y sale en paymentAlert', async () => {
    const tenant = await connected();
    const { order, second } = await duplicatePayment(tenant);
    const doc = await orderDoc(order.id);
    expect(doc?.['paymentStatus']).toBe('paid');
    expect(doc?.['paymentReference']).not.toBe(second.reference);
    expect((await incidentDocs(tenant.tenantId)).map((incident) => incident['kind'])).toEqual(['duplicate_payment']);
    expect((await h.api(tenant, 'owner', 'GET', `/orders/${order.id}`)).body['paymentAlert']).toBe('duplicate_payment');
  });

  it('el mismo pago repetido no es un duplicado', async () => {
    const tenant = await connected();
    const order = await h.seedOrder(tenant.tenantId);
    const link = await linkFor(tenant, order.id);
    for (let i = 0; i < 3; i += 1) await approve(tenant, 'trx_igual', link.reference, link.amountCents);
    expect(await incidentDocs(tenant.tenantId)).toHaveLength(0);
    expect((await h.api(tenant, 'owner', 'GET', `/orders/${order.id}`)).body['paymentAlert'] ?? null).toBeNull();
  });

  it('son únicos por negocio, transacción y clase: repetir el evento no los multiplica', async () => {
    const tenant = await connected();
    const { order, reference, amountCents, transactionId } = await paidOnCancelled(tenant);
    for (let i = 0; i < 3; i += 1) await h.webhook(tenant.tenantId, { transactionId, status: 'APPROVED', reference, amountCents });
    await Promise.all(Array.from({ length: 4 }, () => h.webhook(tenant.tenantId, { transactionId, status: 'APPROVED', reference, amountCents: amountCents + 1 })));
    const kinds = (await incidentDocs(tenant.tenantId)).map((incident) => `${String(incident['transactionId'])}:${String(incident['kind'])}`);
    expect(kinds.filter((kind) => kind === `${transactionId}:paid_on_cancelled`)).toHaveLength(1);
    expect(kinds.filter((kind) => kind === `${transactionId}:amount_mismatch`)).toHaveLength(1);
    expect(order.id).toBeTruthy();
  });

  it('la lista no lleva datos personales ni cuerpos de eventos, solo ids, clase y número de pedido', async () => {
    const tenant = await connected();
    const { order, transactionId } = await paidOnCancelled(tenant);
    const response = await listIncidents(tenant);
    expect(response.status).toBe(200);
    const [item] = itemsOf(response.body);
    expect(Object.keys(item ?? {}).sort()).toEqual(['createdAt', 'id', 'kind', 'orderId', 'orderNumber', 'reference', 'resolvedAt', 'status', 'transactionId']);
    expect(item).toMatchObject({ orderId: order.id, orderNumber: order.orderNumber, kind: 'paid_on_cancelled', status: 'open', transactionId });
    for (const personal of ['Persona de Prueba', '+573000000000', 'Calle 1']) expect(response.raw).not.toContain(personal);
    const stored = JSON.stringify(await incidentDocs(tenant.tenantId));
    for (const personal of ['Persona de Prueba', '+573000000000', 'Calle 1', 'signature', 'checksum']) expect(stored).not.toContain(personal);
  });

  it('filtra por estado y pagina por cursor', async () => {
    const tenant = await connected();
    await paidOnCancelled(tenant);
    await paidOnCancelled(tenant);
    await paidOnCancelled(tenant);
    expect(itemsOf((await listIncidents(tenant, '?status=open')).body)).toHaveLength(3);
    expect(itemsOf((await listIncidents(tenant, '?status=resolved')).body)).toHaveLength(0);
    const first = await listIncidents(tenant, '?limit=2');
    expect(itemsOf(first.body)).toHaveLength(2);
    const cursor = String(first.body['nextCursor']);
    const rest = await listIncidents(tenant, `?limit=2&cursor=${encodeURIComponent(cursor)}`);
    expect(itemsOf(rest.body)).toHaveLength(1);
    expect(rest.body['nextCursor'] ?? null).toBeNull();
    const ids = [...itemsOf(first.body), ...itemsOf(rest.body)].map((item) => item['id']);
    expect(new Set(ids).size).toBe(3);
  });

  it('un negocio no ve ni resuelve los incidentes de otro', async () => {
    const a = await connected();
    const b = await connected();
    await paidOnCancelled(a);
    expect(itemsOf((await listIncidents(b)).body)).toHaveLength(0);
    const [item] = itemsOf((await listIncidents(a)).body);
    const id = String(item?.['id']);
    expect((await h.api(b, 'owner', 'POST', `/payments/incidents/${id}/resolve`)).status).toBe(404);
    expect((await h.api(b, 'owner', 'POST', `/payments/incidents/${id}/refund`)).status).toBe(404);
  });

  describe('reembolsar desde el incidente', () => {
    it('si la pasarela lo rechaza el incidente sigue abierto y se puede volver a pedir', async () => {
      const tenant = await connected();
      await paidOnCancelled(tenant);
      const id = String(itemsOf((await listIncidents(tenant)).body)[0]?.['id']);
      const refund = () => h.api(tenant, 'owner', 'POST', `/payments/incidents/${id}/refund`);

      h.sim.voidMode = 'reject';
      expect((await refund()).body['code']).toBe('refund_rejected');
      expect(itemsOf((await listIncidents(tenant)).body)[0]?.['status']).toBe('open');

      h.sim.voidMode = 'accept';
      const retried = await refund();
      expect(retried.status).toBe(202);
      expect(retried.body['status']).toBe('requested');
      expect(h.sim.callsTo('/void')).toHaveLength(2);
      expect(itemsOf((await listIncidents(tenant)).body)[0]?.['status']).toBe('refund_requested');
    });

    it('paid_on_cancelled: pide la anulación de su transacción, es idempotente y se resuelve solo al confirmarse', async () => {
      const tenant = await connected();
      const { order, transactionId, reference, amountCents } = await paidOnCancelled(tenant);
      const [item] = itemsOf((await listIncidents(tenant)).body);
      const id = String(item?.['id']);

      const first = await h.api(tenant, 'owner', 'POST', `/payments/incidents/${id}/refund`);
      expect(first.status).toBe(202);
      expect(first.body).toMatchObject({ status: 'requested', amountCop: 199_000 });
      const again = await h.api(tenant, 'owner', 'POST', `/payments/incidents/${id}/refund`);
      expect(again.body['refundId']).toBe(first.body['refundId']);
      expect(h.sim.callsTo('/void')).toHaveLength(1);
      expect(h.sim.callsTo('/void')[0]?.path).toBe(`/v1/transactions/${transactionId}/void`);
      expect(itemsOf((await listIncidents(tenant)).body)[0]?.['status']).toBe('refund_requested');
      expect((await h.api(tenant, 'owner', 'GET', `/orders/${order.id}`)).body['paymentAlert']).toBe('paid_on_cancelled');

      h.sim.transactions.set(transactionId, { status: 'VOIDED', reference, amountCents, currency: 'COP' });
      await h.webhook(tenant.tenantId, { transactionId, status: 'VOIDED', reference, amountCents });
      expect(itemsOf((await listIncidents(tenant)).body)[0]?.['status']).toBe('resolved');
      expect((await h.api(tenant, 'owner', 'GET', `/orders/${order.id}`)).body['paymentAlert'] ?? null).toBeNull();
    });

    it('duplicate_payment: reembolsa la segunda transacción, no la que pagó el pedido, y no cambia los montos del pedido', async () => {
      const tenant = await connected();
      const { order, secondTx } = await duplicatePayment(tenant);
      const [item] = itemsOf((await listIncidents(tenant)).body);
      const response = await h.api(tenant, 'owner', 'POST', `/payments/incidents/${String(item?.['id'])}/refund`);
      expect(response.status).toBe(202);
      expect(h.sim.callsTo('/void')[0]?.path).toBe(`/v1/transactions/${secondTx}/void`);
      expect(await orderDoc(order.id)).toMatchObject({ paymentStatus: 'paid', refundedCop: 0 });
      const entry = await h.mongo.db.collection('payment_refunds').findOne({ tenantId: tenant.tenantId });
      expect(entry?.['orderId']).toBeNull();
    });

    it('amount_mismatch y unconfirmed no se reembolsan desde SalePilot (409 not_refundable)', async () => {
      const tenant = await connected();
      const order = await h.seedOrder(tenant.tenantId);
      const { reference, amountCents } = await linkFor(tenant, order.id);
      await h.webhook(tenant.tenantId, { transactionId: 'trx_m', status: 'APPROVED', reference, amountCents: amountCents + 100 });
      await h.webhook(tenant.tenantId, { transactionId: 'trx_u', status: 'APPROVED', reference, amountCents });
      const items = itemsOf((await listIncidents(tenant)).body);
      expect(items.map((item) => item['kind']).sort()).toEqual(['amount_mismatch', 'unconfirmed']);
      for (const item of items) {
        const response = await h.api(tenant, 'owner', 'POST', `/payments/incidents/${String(item['id'])}/refund`);
        expect([response.status, response.body['code']]).toEqual([409, 'not_refundable']);
      }
      expect(h.sim.callsTo('/void')).toHaveLength(0);
    });
  });

  describe('resolver a mano', () => {
    it('owner y admin lo marcan resuelto; viewer y agent no pueden', async () => {
      const tenant = await connected();
      await paidOnCancelled(tenant);
      await paidOnCancelled(tenant);
      const [first, second] = itemsOf((await listIncidents(tenant)).body);
      for (const role of ['viewer', 'agent'] as const) {
        expect((await h.api(tenant, role, 'POST', `/payments/incidents/${String(first?.['id'])}/resolve`)).status).toBe(403);
      }
      const byAdmin = await h.api(tenant, 'admin', 'POST', `/payments/incidents/${String(first?.['id'])}/resolve`);
      expect(byAdmin.status).toBe(200);
      expect(byAdmin.body).toMatchObject({ status: 'resolved' });
      expect((await h.api(tenant, 'owner', 'POST', `/payments/incidents/${String(second?.['id'])}/resolve`)).body['status']).toBe('resolved');
      // Un incidente resuelto ya no se puede reembolsar.
      expect((await h.api(tenant, 'owner', 'POST', `/payments/incidents/${String(first?.['id'])}/refund`)).body['code']).toBe('not_refundable');
    });

    it('al resolverlo desaparece el aviso del pedido', async () => {
      const tenant = await connected();
      const { order } = await paidOnCancelled(tenant);
      const [item] = itemsOf((await listIncidents(tenant)).body);
      await h.api(tenant, 'owner', 'POST', `/payments/incidents/${String(item?.['id'])}/resolve`);
      expect((await h.api(tenant, 'owner', 'GET', `/orders/${order.id}`)).body['paymentAlert'] ?? null).toBeNull();
    });
  });
});
