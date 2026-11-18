import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WOMPI_KEYS, connectWompi, sealedFieldsOf, startHarness, type Harness } from '../../../testing/harness.js';

describe('llaves de Wompi (API completa, Mongo en memoria y Wompi simulado)', { timeout: 120_000 }, () => {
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

  const providerDoc = async (tenantId: string) => h.mongo.db.collection('payment_providers').findOne({ tenantId });
  const secrets = Object.values(WOMPI_KEYS).filter((value) => value !== WOMPI_KEYS.publicKey);

  const expectNoSecrets = (raw: string): void => {
    for (const secret of secrets) expect(raw).not.toContain(secret);
  };

  it('formas mal o modos mezclados dan 422 con details.fields y no guardan nada', async () => {
    const tenant = await h.newTenant();
    const malformed = await h.api(tenant, 'owner', 'PUT', '/store-settings/payments/wompi', { ...WOMPI_KEYS, publicKey: 'cualquier-cosa' });
    expect(malformed.status).toBe(422);
    expect(malformed.body['code']).toBe('invalid_credentials');
    expect(malformed.body['details']).toMatchObject({ fields: [{ field: 'publicKey' }] });

    const mixed = await h.api(tenant, 'owner', 'PUT', '/store-settings/payments/wompi', { ...WOMPI_KEYS, privateKey: 'prv_prod_abcdefgh1234' });
    expect(mixed.status).toBe(422);
    expect(mixed.body['details']).toMatchObject({ fields: [{ field: 'privateKey' }] });

    expect(await providerDoc(tenant.tenantId)).toBeNull();
    expect(h.sim.calls).toHaveLength(0);
    expectNoSecrets(malformed.raw + mixed.raw);
  });

  it('una llave pública que Wompi no reconoce da 422 y no guarda nada', async () => {
    const tenant = await h.newTenant();
    h.sim.rejectedPublicKeys.add(WOMPI_KEYS.publicKey);
    const response = await connectWompi(h, tenant);
    expect(response.status).toBe(422);
    expect(response.body['details']).toMatchObject({ fields: [{ field: 'publicKey' }] });
    expect(await providerDoc(tenant.tenantId)).toBeNull();
  });

  it('con Wompi caído da 502 payment_provider_error y no guarda nada', async () => {
    const tenant = await h.newTenant();
    h.sim.down = true;
    const response = await connectWompi(h, tenant);
    expect(response.status).toBe(502);
    expect(response.body['code']).toBe('payment_provider_error');
    expect(await providerDoc(tenant.tenantId)).toBeNull();
  });

  it('conecta: cifra por campo, devuelve solo keyHint, mode y lastVerifiedAt y ninguna respuesta lleva los secretos', async () => {
    const tenant = await h.newTenant();
    const response = await connectWompi(h, tenant);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ provider: 'wompi', status: 'connected', mode: 'test', keyHint: '…1234' });
    expect(typeof response.body['lastVerifiedAt']).toBe('string');
    expect(Object.keys(response.body).sort()).toEqual(['keyHint', 'lastVerifiedAt', 'mode', 'provider', 'status']);

    const doc = await providerDoc(tenant.tenantId);
    const sealed = sealedFieldsOf(doc);
    expect(Object.keys(sealed).sort()).toEqual(['eventsSecret', 'integritySecret', 'privateKey']);
    for (const value of Object.values(sealed)) expect(value).toMatch(/^v1\./);
    expectNoSecrets(JSON.stringify(doc));

    const everything = [
      response.raw,
      (await h.api(tenant, 'owner', 'GET', '/store-settings/payments')).raw,
      (await h.api(tenant, 'owner', 'POST', '/store-settings/payments/wompi/verify')).raw,
      (await h.api(tenant, 'admin', 'GET', '/store-settings/payments')).raw,
    ].join('\n');
    expectNoSecrets(everything);
  });

  it('el mismo secreto cifra distinto en cada negocio (llave por negocio)', async () => {
    const a = await h.newTenant();
    const b = await h.newTenant();
    await connectWompi(h, a);
    await connectWompi(h, b);
    const sealedA = sealedFieldsOf(await providerDoc(a.tenantId));
    const sealedB = sealedFieldsOf(await providerDoc(b.tenantId));
    expect(sealedA['privateKey']).not.toBe(sealedB['privateKey']);
  });

  it('solo el owner conecta, verifica y desconecta', async () => {
    const tenant = await h.newTenant();
    for (const role of ['admin', 'agent', 'viewer'] as const) {
      expect((await h.api(tenant, role, 'PUT', '/store-settings/payments/wompi', { ...WOMPI_KEYS })).status).toBe(403);
      expect((await h.api(tenant, role, 'POST', '/store-settings/payments/wompi/verify')).status).toBe(403);
      expect((await h.api(tenant, role, 'DELETE', '/store-settings/payments/wompi')).status).toBe(403);
    }
    expect(await providerDoc(tenant.tenantId)).toBeNull();
  });

  it('verificar recupera o invalida según lo que diga Wompi, y un fallo de red no cambia nada', async () => {
    const tenant = await h.newTenant();
    await connectWompi(h, tenant);

    h.sim.rejectedPublicKeys.add(WOMPI_KEYS.publicKey);
    expect((await h.api(tenant, 'owner', 'POST', '/store-settings/payments/wompi/verify')).body['status']).toBe('invalid_credentials');
    h.sim.rejectedPublicKeys.clear();
    expect((await h.api(tenant, 'owner', 'POST', '/store-settings/payments/wompi/verify')).body['status']).toBe('connected');

    h.sim.down = true;
    expect((await h.api(tenant, 'owner', 'POST', '/store-settings/payments/wompi/verify')).status).toBe(502);
    expect((await providerDoc(tenant.tenantId))?.['status']).toBe('connected');
  });

  it('desconectar cierra los cobros pendientes (pedido expired) y devuelve la tienda publicada a borrador', async () => {
    const tenant = await h.newTenant();
    await connectWompi(h, tenant);
    const order = await h.seedOrder(tenant.tenantId);
    expect((await h.api(tenant, 'owner', 'POST', `/orders/${order.id}/payment-link`)).status).toBe(201);
    await h.mongo.db.collection('store_settings').updateOne(
      { tenantId: tenant.tenantId },
      { $set: { status: 'published', 'manualPayments.bankTransfer.isEnabled': false, 'manualPayments.cashOnDelivery.isEnabled': false } },
    );

    const response = await h.api(tenant, 'owner', 'DELETE', '/store-settings/payments/wompi');
    expect(response.status).toBe(200);
    expect(await providerDoc(tenant.tenantId)).toBeNull();
    expect(await h.mongo.db.collection('payment_attempts').countDocuments({ tenantId: tenant.tenantId, status: 'pending' })).toBe(0);
    expect((await h.docById('orders', order.id))?.['paymentStatus']).toBe('expired');
    expect((await h.mongo.db.collection('store_settings').findOne({ tenantId: tenant.tenantId }))?.['status']).toBe('draft');
  });

  it('desconectar algo que no está conectado da 404', async () => {
    const tenant = await h.newTenant();
    expect((await h.api(tenant, 'owner', 'DELETE', '/store-settings/payments/wompi')).status).toBe(404);
  });
});
