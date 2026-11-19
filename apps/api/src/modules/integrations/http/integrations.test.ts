import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';
import { INVALID_SECRET } from '../../../testing/providerSim.js';
import { signWebhookBody } from '../domain/rules.js';

type Json = Record<string, unknown>;

const SECRET = 'clave-del-negocio-123';
const SIGNING = 'secreto-de-firma-del-negocio-9999';

const carrierBody = (provider = 'servientrega', secret = SECRET): Json => ({ provider, name: `Guías ${provider}`, credentials: { identifier: 'ventas@negocio.co', secret, accountCode: '900123' } });
const alegraBody = (token = SECRET): Json => ({ provider: 'alegra', name: 'Facturación Alegra', credentials: { email: 'ventas@negocio.co', token } });
const siigoBody = (accessKey = SECRET): Json => ({ provider: 'siigo', name: 'Facturación Siigo', credentials: { username: 'api@negocio.co', accessKey } });

describe('integraciones: conexión, webhook propio, guía de envío y factura (API completa; proveedores simulados)', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  beforeEach(() => {
    h.providers.reset();
    h.webhooks.reset();
  });

  const items = (response: { body: Json }): Json[] => (Array.isArray(response.body['items']) ? response.body['items'].map((item) => Object.fromEntries(Object.entries(Object(item)))) : []);
  /** Negocio con el límite de integraciones del plan holgado (el plan gratuito permite una sola). */
  const roomy = async (): Promise<TestTenant> => {
    const t = await h.newTenant({ users: true });
    await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'active', planId: 'plan_pro', trialEndsAt: null } });
    return t;
  };
  const connect = async (t: TestTenant, body: Json): Promise<Json> => {
    const created = await h.api(t, 'owner', 'POST', '/integrations/credentials', body);
    if (created.status !== 201) throw new Error(`No se conectó: ${created.raw}`);
    return created.body;
  };
  const order = (t: TestTenant, input: { orderStatus?: string; paymentStatus?: string } = {}) => h.seedOrder(t.tenantId, input);
  const orderView = async (t: TestTenant, id: string): Promise<Json> => (await h.api(t, 'owner', 'GET', `/orders/${id}`)).body;
  const integrationDoc = (id: string) => h.docById('integrations', id);

  describe('conectar transportadoras y facturación con credenciales del negocio', () => {
    it('valida con el proveedor, guarda las credenciales cifradas por campo y nunca las devuelve', async () => {
      const t = await roomy();
      const created = await h.api(t, 'owner', 'POST', '/integrations/credentials', carrierBody());
      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({ provider: 'servientrega', name: 'Guías servientrega', status: 'connected', lastErrorCode: null, endpointUrl: null });
      expect(created.raw).not.toContain(SECRET);
      expect(h.providers.callsTo('servientrega', '/account')).toHaveLength(1);
      expect(h.providers.calls[0]?.headers['authorization']).toBe(`Basic ${Buffer.from(`ventas@negocio.co:${SECRET}`).toString('base64')}`);

      const doc = await integrationDoc(String(created.body['id']));
      const sealed = Object(doc?.['sealed']);
      expect(Object.keys(sealed).sort()).toEqual(['accountCode', 'identifier', 'secret']);
      for (const value of Object.values(sealed)) expect(String(value)).toMatch(/^v1\./);
      expect(JSON.stringify(doc)).not.toContain(SECRET);

      const listed = await h.api(t, 'viewer', 'GET', '/integrations');
      expect(items(listed).map((item) => item['provider'])).toEqual(['servientrega']);
      expect(listed.raw).not.toContain(SECRET);
      expect(listed.raw).not.toContain('v1.');
    });

    it.each([
      ['alegra', alegraBody(), '/company'],
      ['siigo', siigoBody(), '/auth'],
    ])('conecta %s con su forma de credenciales y le pide validarlas', async (provider, body, path) => {
      const t = await roomy();
      const created = await h.api(t, 'admin', 'POST', '/integrations/credentials', body);
      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({ provider, status: 'connected' });
      expect(h.providers.callsTo(provider === 'alegra' ? 'alegra' : 'siigo', path)).toHaveLength(1);
      // Siigo exige el Partner-Id de SalePilot como aliado; el negocio nunca lo escribe.
      if (provider === 'siigo') expect(h.providers.calls[0]?.headers['partner-id']).toBe(h.providers.partnerId);
      expect(created.raw).not.toContain(SECRET);
    });

    it('credenciales rechazadas por el proveedor: 422 invalid_credentials, no guarda nada y no repite el valor', async () => {
      const t = await roomy();
      for (const body of [carrierBody('coordinadora', INVALID_SECRET), alegraBody(INVALID_SECRET), siigoBody(INVALID_SECRET)]) {
        const response = await h.api(t, 'owner', 'POST', '/integrations/credentials', body);
        expect([response.status, response.body['code']]).toEqual([422, 'invalid_credentials']);
        expect(response.raw).not.toContain(INVALID_SECRET);
      }
      expect(items(await h.api(t, 'owner', 'GET', '/integrations'))).toHaveLength(0);
    });

    it('la forma de las credenciales debe ser la del proveedor y el proveedor debe responder', async () => {
      const t = await roomy();
      const mixed = await h.api(t, 'owner', 'POST', '/integrations/credentials', { provider: 'siigo', name: 'Mezcla', credentials: { email: 'a@b.co', token: SECRET } });
      expect([400, 422]).toContain(mixed.status);
      h.providers.down = true;
      const down = await h.api(t, 'owner', 'POST', '/integrations/credentials', alegraBody());
      expect([down.status, down.body['code']]).toEqual([502, 'provider_error']);
      expect(down.raw).not.toContain(SECRET);
      expect(items(await h.api(t, 'owner', 'GET', '/integrations'))).toHaveLength(0);
    });

    it('una conexión por proveedor: repetirlo pide reemplazar las credenciales', async () => {
      const t = await roomy();
      await connect(t, alegraBody());
      const again = await h.api(t, 'owner', 'POST', '/integrations/credentials', alegraBody());
      expect(again.status).toBe(422);
      expect(JSON.stringify(again.body['details'])).toContain('provider');
    });

    it('reemplazar las credenciales: valida con el proveedor, las anteriores dejan de usarse y la conexión vuelve a estar sana', async () => {
      const t = await roomy();
      const created = await connect(t, carrierBody());
      const id = String(created['id']);
      await h.patchDoc('integrations', id, { status: 'sync_error', lastErrorCode: 'invalid_credentials' });

      const bad = await h.api(t, 'owner', 'PUT', `/integrations/${id}/credentials`, { credentials: { identifier: 'ventas@negocio.co', secret: INVALID_SECRET } });
      expect([bad.status, bad.body['code']]).toEqual([422, 'invalid_credentials']);
      expect((await integrationDoc(id))?.['status']).toBe('sync_error');

      const before = JSON.stringify((await integrationDoc(id))?.['sealed']);
      const ok = await h.api(t, 'owner', 'PUT', `/integrations/${id}/credentials`, { credentials: { identifier: 'nuevo@negocio.co', secret: 'otra-clave-larga-456' } });
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({ status: 'connected', lastErrorCode: null });
      expect(JSON.stringify((await integrationDoc(id))?.['sealed'])).not.toBe(before);
      expect(ok.raw).not.toContain('otra-clave-larga-456');

      // Otro proveedor o un webhook no se reemplazan por aquí (404).
      const hook = await h.api(t, 'owner', 'POST', '/integrations/custom-webhook', { name: 'ERP', url: 'https://erp.negocio.co/hook', signingSecret: SIGNING });
      expect((await h.api(t, 'owner', 'PUT', `/integrations/${String(hook.body['id'])}/credentials`, { credentials: { identifier: 'a@b.co', secret: 'clave-larga-1' } })).status).toBe(404);
    });

    it('solo owner y admin conectan; agent y viewer leen; cada negocio ve solo lo suyo', async () => {
      const t = await roomy();
      const other = await roomy();
      const created = await connect(t, alegraBody());
      for (const role of ['agent', 'viewer'] as const) {
        expect((await h.api(t, role, 'POST', '/integrations/credentials', carrierBody())).status, role).toBe(403);
        expect((await h.api(t, role, 'GET', '/integrations')).status, role).toBe(200);
        expect((await h.api(t, role, 'PATCH', `/integrations/${String(created['id'])}`, { status: 'disconnected' })).status, role).toBe(403);
      }
      expect((await h.call('GET', '/integrations')).status).toBe(401);
      expect(items(await h.api(other, 'owner', 'GET', '/integrations'))).toHaveLength(0);
      expect((await h.api(other, 'owner', 'PUT', `/integrations/${String(created['id'])}/credentials`, { credentials: { email: 'a@b.co', token: 'clave-larga-1' } })).status).toBe(404);
      expect((await h.api(other, 'owner', 'PATCH', `/integrations/${String(created['id'])}`, { status: 'disconnected' })).status).toBe(404);
    });
  });

  describe('plan: función, cupo connectors y estado', () => {
    it('el plan gratuito admite una integración (cupo connectors); desconectar libera el cupo y reconectar lo vuelve a gastar', async () => {
      const t = await h.newTenant({ users: true });
      const first = await connect(t, alegraBody());
      const full = await h.api(t, 'owner', 'POST', '/integrations/credentials', carrierBody());
      expect([full.status, full.body['code']]).toEqual([402, 'plan_limit_reached']);
      expect(Object(full.body['details'])).toMatchObject({ metric: 'connectors', planLimit: 1 });
      expect(Object(Object((await h.api(t, 'owner', 'GET', '/billing/entitlements')).body)['usage'])['connectors']).toBe(1);

      const off = await h.api(t, 'owner', 'PATCH', `/integrations/${String(first['id'])}`, { status: 'disconnected' });
      expect(off.body).toMatchObject({ status: 'disconnected' });
      const second = await connect(t, carrierBody());
      const back = await h.api(t, 'owner', 'PATCH', `/integrations/${String(first['id'])}`, { status: 'connected' });
      expect([back.status, back.body['code']]).toEqual([402, 'plan_limit_reached']);
      await h.api(t, 'owner', 'PATCH', `/integrations/${String(second['id'])}`, { status: 'disconnected' });
      expect((await h.api(t, 'owner', 'PATCH', `/integrations/${String(first['id'])}`, { status: 'connected' })).body).toMatchObject({ status: 'connected' });
    });

    it('la persona solo conecta o desconecta; el resto de estados los pone el sistema', async () => {
      const t = await roomy();
      const created = await connect(t, alegraBody());
      for (const status of ['syncing', 'sync_error']) {
        expect((await h.api(t, 'owner', 'PATCH', `/integrations/${String(created['id'])}`, { status })).status).toBe(422);
      }
      expect((await h.api(t, 'owner', 'PATCH', '/integrations/int_no_existe', { status: 'connected' })).status).toBe(404);
    });

    it('con la prueba vencida se lee y todo cambio responde 402 trial_expired', async () => {
      const t = await roomy();
      const created = await connect(t, alegraBody());
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      expect((await h.api(t, 'viewer', 'GET', '/integrations')).status).toBe(200);
      for (const response of [
        await h.api(t, 'owner', 'POST', '/integrations/credentials', carrierBody()),
        await h.api(t, 'owner', 'POST', '/integrations/custom-webhook', { name: 'ERP', url: 'https://erp.negocio.co/hook', signingSecret: SIGNING }),
        await h.api(t, 'owner', 'PATCH', `/integrations/${String(created['id'])}`, { status: 'disconnected' }),
        await h.api(t, 'owner', 'PUT', `/integrations/${String(created['id'])}/credentials`, { credentials: { email: 'a@b.co', token: 'clave-larga-1' } }),
      ]) {
        expect([response.status, response.body['code']]).toEqual([402, 'trial_expired']);
      }
    });

    it('la conexión con Shopify, WooCommerce, Meta y Google (OAuth) aún no está disponible: 502 sin gastar cupo; los demás tienen su propia ruta (422)', async () => {
      const t = await roomy();
      for (const provider of ['shopify', 'woocommerce', 'meta_catalog', 'google_merchant']) {
        const response = await h.api(t, 'owner', 'POST', '/integrations/connect-sessions', { provider, name: 'Tienda' });
        expect([response.status, response.body['code']], provider).toEqual([502, 'provider_error']);
      }
      expect((await h.api(t, 'owner', 'POST', '/integrations/connect-sessions', { provider: 'custom_webhook', name: 'ERP' })).status).toBe(422);
      expect((await h.api(t, 'owner', 'POST', '/integrations/connect-sessions', { provider: 'siigo', name: 'Siigo' })).status).toBe(422);
      expect(items(await h.api(t, 'owner', 'GET', '/integrations'))).toHaveLength(0);
    });
  });

  describe('webhook propio: dirección pública (SSRF), firma y envíos', () => {
    const create = (t: TestTenant, url: string) => h.api(t, 'owner', 'POST', '/integrations/custom-webhook', { name: 'ERP', url, signingSecret: SIGNING });

    it('guarda la dirección, cifra el secreto de firma y no lo devuelve', async () => {
      const t = await roomy();
      const created = await create(t, 'https://erp.negocio.co/hooks/salepilot');
      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({ provider: 'custom_webhook', status: 'connected', endpointUrl: 'https://erp.negocio.co/hooks/salepilot' });
      expect(created.raw).not.toContain(SIGNING);
      expect(JSON.stringify(await integrationDoc(String(created.body['id'])))).not.toContain(SIGNING);
    });

    it.each([
      ['http sin cifrar', 'http://erp.negocio.co/hook'],
      ['localhost', 'https://localhost/hook'],
      ['una IP en lugar de un dominio', 'https://93.184.216.34/hook'],
      ['una IP privada', 'https://10.0.0.5/hook'],
      ['los metadatos de la nube', 'https://169.254.169.254/latest'],
      ['IPv6 de loopback', 'https://[::1]/hook'],
      ['con usuario y clave', 'https://usuario:clave@erp.negocio.co/hook'],
      ['un nombre de red interna', 'https://api.interno.internal/hook'],
      ['un nombre sin dominio', 'https://servidor/hook'],
      ['otro protocolo', 'ftp://erp.negocio.co/hook'],
      ['con fragmento', 'https://erp.negocio.co/hook#x'],
    ])('rechaza %s (422 invalid_webhook_url)', async (_label, url) => {
      const t = await roomy();
      const response = await create(t, url);
      expect([response.status, response.body['code']]).toEqual([422, 'invalid_webhook_url']);
    });

    it('rechaza un dominio que resuelve a una dirección privada, aunque también tenga una pública, o que no resuelve', async () => {
      const t = await roomy();
      h.webhooks.addresses.set('trampa.negocio.co', ['10.1.2.3']);
      h.webhooks.addresses.set('mixto.negocio.co', ['93.184.216.34', '169.254.169.254']);
      h.webhooks.addresses.set('v6.negocio.co', ['fd00::1']);
      h.webhooks.addresses.set('mapeada.negocio.co', ['::ffff:127.0.0.1']);
      h.webhooks.addresses.set('nada.negocio.co', null);
      for (const host of ['trampa', 'mixto', 'v6', 'mapeada', 'nada']) {
        expect((await create(t, `https://${host}.negocio.co/hook`)).body['code'], host).toBe('invalid_webhook_url');
      }
      expect(items(await h.api(t, 'owner', 'GET', '/integrations'))).toHaveLength(0);
    });

    it('cambiar la dirección o rotar el secreto: el anterior deja de usarse; las mismas validaciones; otro proveedor, 404', async () => {
      const t = await roomy();
      const created = await create(t, 'https://erp.negocio.co/hook');
      const id = String(created.body['id']);
      const bad = await h.api(t, 'owner', 'PUT', `/integrations/${id}/custom-webhook`, { url: 'https://10.0.0.1/x', signingSecret: SIGNING });
      expect(bad.body['code']).toBe('invalid_webhook_url');
      const ok = await h.api(t, 'owner', 'PUT', `/integrations/${id}/custom-webhook`, { url: 'https://erp2.negocio.co/hook', signingSecret: 'secreto-nuevo-de-firma-1234' });
      expect(ok.body).toMatchObject({ endpointUrl: 'https://erp2.negocio.co/hook', status: 'connected' });
      const alegra = await connect(t, alegraBody());
      expect((await h.api(t, 'owner', 'PUT', `/integrations/${String(alegra['id'])}/custom-webhook`, { url: 'https://erp.negocio.co/h', signingSecret: SIGNING })).status).toBe(404);
    });

    it('envía los eventos del pedido firmados (HMAC-SHA256 con marca de tiempo), sin datos personales del cliente', async () => {
      const t = await roomy();
      const store = await h.newStore(t);
      const hook = await create(t, 'https://erp.negocio.co/hook');
      await h.placeOrder(store, { phone: '+573009998877' });
      await h.flushMail();

      const sent = h.webhooks.sent.find((entry) => entry.headers['x-salepilot-event'] === 'order.created');
      expect(sent?.url).toBe('https://erp.negocio.co/hook');
      const timestamp = sent?.headers['x-salepilot-timestamp'] ?? '';
      expect(sent?.headers['x-salepilot-signature']).toBe(signWebhookBody(SIGNING, timestamp, sent?.body ?? ''));
      expect(sent?.headers['x-salepilot-signature']).not.toBe(signWebhookBody('otro-secreto-cualquiera-0000', timestamp, sent?.body ?? ''));
      const payload = JSON.parse(sent?.body ?? '{}') as Json;
      expect(payload).toMatchObject({ type: 'order.created', data: { orderStatus: expect.any(String), paymentStatus: expect.any(String) } });
      expect(String(payload['id'])).toMatch(/^evt_/);
      expect(sent?.body).not.toContain('Persona de Prueba');
      expect(sent?.body).not.toContain('3009998877');
      expect(sent?.body).not.toContain('persona@ejemplo.co');
      expect(items(await h.api(t, 'owner', 'GET', '/integrations')).find((item) => item['id'] === hook.body['id'])).toMatchObject({ status: 'connected' });
      expect(typeof (await h.api(t, 'owner', 'GET', '/integrations')).body['items']).toBe('object');
    });

    it('si el negocio no responde la conexión queda con error y vuelve a estar sana al recibir un envío; una desconectada no recibe nada', async () => {
      const t = await roomy();
      const store = await h.newStore(t);
      const hook = await create(t, 'https://erp.negocio.co/hook');
      const id = String(hook.body['id']);
      h.webhooks.respond = 500;
      await h.placeOrder(store);
      await h.flushMail();
      expect(await integrationDoc(id)).toMatchObject({ status: 'sync_error', lastErrorCode: 'provider_unavailable' });
      h.webhooks.respond = 'down';
      await h.placeOrder(store);
      await h.flushMail();
      expect(await integrationDoc(id)).toMatchObject({ status: 'sync_error' });
      h.webhooks.respond = 200;
      await h.placeOrder(store);
      await h.flushMail();
      expect(await integrationDoc(id)).toMatchObject({ status: 'connected', lastErrorCode: null });
      expect((await integrationDoc(id))?.['lastSyncAt']).toBeTruthy();

      await h.api(t, 'owner', 'PATCH', `/integrations/${id}`, { status: 'disconnected' });
      const before = h.webhooks.sent.length;
      await h.placeOrder(store);
      await h.flushMail();
      expect(h.webhooks.sent).toHaveLength(before);
    });

    it('el DNS se vuelve a comprobar en cada envío: si el dominio pasa a una dirección privada, no se envía nada', async () => {
      const t = await roomy();
      const store = await h.newStore(t);
      const hook = await create(t, 'https://erp.negocio.co/hook');
      h.webhooks.addresses.set('erp.negocio.co', ['192.168.1.20']);
      await h.placeOrder(store);
      await h.flushMail();
      expect(h.webhooks.sent).toHaveLength(0);
      expect(await integrationDoc(String(hook.body['id']))).toMatchObject({ status: 'sync_error' });
    });

    it('cada negocio recibe solo sus propios eventos', async () => {
      const a = await roomy();
      const b = await roomy();
      const storeA = await h.newStore(a);
      await create(b, 'https://otro.negocio.co/hook');
      await h.placeOrder(storeA);
      await h.flushMail();
      expect(h.webhooks.sent).toHaveLength(0);
    });
  });

  describe('guía de envío (POST /orders/{id}/shipment)', () => {
    it('crea la guía con la transportadora conectada y la deja en el pedido', async () => {
      const t = await roomy();
      const carrier = await connect(t, carrierBody());
      const placed = await order(t, { orderStatus: 'confirmed' });
      const created = await h.api(t, 'agent', 'POST', `/orders/${placed.id}/shipment`);
      expect(created.status).toBe(201);
      expect(created.body['shipment']).toMatchObject({ integrationId: carrier['id'], carrier: 'servientrega', status: 'created' });
      const shipment = Object(created.body['shipment']);
      expect(String(shipment['trackingNumber'])).toMatch(/^220/);
      expect(String(shipment['trackingUrl'])).toMatch(/^https:\/\//);
      expect((await orderView(t, placed.id))['shipment']).toMatchObject({ trackingNumber: shipment['trackingNumber'] });

      const call = h.providers.callsTo('servientrega', '/shipments')[0];
      expect(call?.headers['x-account-code']).toBe('900123');
      expect(call?.body).toMatchObject({ reference: placed.orderNumber, address: { city: 'Bogotá' }, items: [{ description: 'Producto de prueba', quantity: 1 }] });
      expect(await integrationDoc(String(carrier['id']))).toMatchObject({ status: 'connected' });
    });

    it('un pedido con guía responde 409 shipment_exists sin llamar otra vez al proveedor; el guardado es atómico', async () => {
      const t = await roomy();
      await connect(t, carrierBody());
      const placed = await order(t, { orderStatus: 'preparing' });
      expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`)).status).toBe(201);
      const again = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`);
      expect([again.status, again.body['code']]).toEqual([409, 'shipment_exists']);
      expect(h.providers.callsTo('servientrega', '/shipments')).toHaveLength(1);
    });

    it('dos peticiones a la vez piden una sola guía', async () => {
      const t = await roomy();
      await connect(t, carrierBody());
      const placed = await order(t, { orderStatus: 'confirmed' });
      h.providers.delayMs = 250;
      const results = await Promise.all([h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`), h.api(t, 'agent', 'POST', `/orders/${placed.id}/shipment`)]);
      expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
      expect(h.providers.callsTo('servientrega', '/shipments')).toHaveLength(1);
    });

    it('solo pedidos confirmados o en preparación y con dirección: 409 order_not_eligible', async () => {
      const t = await roomy();
      await connect(t, carrierBody());
      for (const orderStatus of ['pending_confirmation', 'shipped', 'delivered', 'cancelled']) {
        const placed = await order(t, { orderStatus });
        const response = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`);
        expect([response.status, response.body['code']], orderStatus).toEqual([409, 'order_not_eligible']);
      }
      const sinDireccion = await order(t, { orderStatus: 'confirmed' });
      await h.patchDoc('orders', sinDireccion.id, { 'shippingAddress.addressLine': '  ' });
      expect((await h.api(t, 'owner', 'POST', `/orders/${sinDireccion.id}/shipment`)).body['code']).toBe('order_not_eligible');
      expect(h.providers.callsTo('servientrega', '/shipments')).toHaveLength(0);
    });

    it('sin transportadora conectada 409; con varias pide cuál (422); una desconectada o ajena no sirve', async () => {
      const t = await roomy();
      const placed = await order(t, { orderStatus: 'confirmed' });
      expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`)).body['code']).toBe('integration_not_connected');
      const first = await connect(t, carrierBody('servientrega'));
      const second = await connect(t, carrierBody('coordinadora'));
      const ambiguous = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`);
      expect(ambiguous.status).toBe(422);
      expect(JSON.stringify(ambiguous.body['details'])).toContain('integrationId');
      await h.api(t, 'owner', 'PATCH', `/integrations/${String(first['id'])}`, { status: 'disconnected' });
      const bad = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`, { integrationId: String(first['id']) });
      expect(bad.status).toBe(422);
      const other = await roomy();
      const foreign = await connect(other, carrierBody('interrapidisimo'));
      expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`, { integrationId: String(foreign['id']) })).status).toBe(422);
      const ok = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`, { integrationId: String(second['id']) });
      expect(ok.body['shipment']).toMatchObject({ carrier: 'coordinadora' });
    });

    it('la transportadora rechaza: 422 shipment_rejected con un motivo claro (nunca su texto), sin guardar nada', async () => {
      const t = await roomy();
      const carrier = await connect(t, carrierBody());
      const noCoverage = await order(t, { orderStatus: 'confirmed' });
      await h.patchDoc('orders', noCoverage.id, { 'shippingAddress.addressLine': 'Vereda sin cobertura' });
      const rejected = await h.api(t, 'owner', 'POST', `/orders/${noCoverage.id}/shipment`);
      expect([rejected.status, rejected.body['code']]).toEqual([422, 'shipment_rejected']);
      expect(String(rejected.body['message'])).toBe('La transportadora no tiene cobertura para esta dirección.');
      expect(rejected.raw).not.toContain('texto crudo');
      const incomplete = await order(t, { orderStatus: 'confirmed' });
      await h.patchDoc('orders', incomplete.id, { 'shippingAddress.addressLine': 'datos incompletos' });
      expect(String((await h.api(t, 'owner', 'POST', `/orders/${incomplete.id}/shipment`)).body['message'])).toContain('Faltan datos del envío');
      expect((await orderView(t, noCoverage.id))['shipment']).toBeNull();
      expect(await integrationDoc(String(carrier['id']))).toMatchObject({ status: 'connected' });
      // Corregida la dirección, el mismo pedido sí se despacha.
      await h.patchDoc('orders', noCoverage.id, { 'shippingAddress.addressLine': 'Calle 1 # 2-3' });
      expect((await h.api(t, 'owner', 'POST', `/orders/${noCoverage.id}/shipment`)).status).toBe(201);
    });

    it('la transportadora no responde: 502, la conexión queda con error y se recupera sola al volver', async () => {
      const t = await roomy();
      const carrier = await connect(t, carrierBody());
      const placed = await order(t, { orderStatus: 'confirmed' });
      h.providers.down = true;
      const down = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`);
      expect([down.status, down.body['code']]).toEqual([502, 'provider_error']);
      expect(await integrationDoc(String(carrier['id']))).toMatchObject({ status: 'sync_error', lastErrorCode: 'provider_unavailable' });
      expect((await orderView(t, placed.id))['shipment']).toBeNull();
      h.providers.down = false;
      expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`)).status).toBe(201);
      expect(await integrationDoc(String(carrier['id']))).toMatchObject({ status: 'connected', lastErrorCode: null });
    });

    it('credenciales revocadas en la transportadora: 422 con el motivo y la conexión queda con invalid_credentials', async () => {
      const t = await roomy();
      const carrier = await connect(t, carrierBody());
      const placed = await order(t, { orderStatus: 'confirmed' });
      h.providers.authRevoked = true;
      const response = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`);
      expect([response.status, response.body['code']]).toEqual([422, 'shipment_rejected']);
      expect(String(response.body['message'])).toContain('Actualízalas en Integraciones');
      expect(await integrationDoc(String(carrier['id']))).toMatchObject({ status: 'sync_error', lastErrorCode: 'invalid_credentials' });
    });

    it('permisos, pedido ajeno o inexistente y prueba vencida', async () => {
      const t = await roomy();
      const other = await roomy();
      await connect(t, carrierBody());
      const placed = await order(t, { orderStatus: 'confirmed' });
      expect((await h.api(t, 'viewer', 'POST', `/orders/${placed.id}/shipment`)).status).toBe(403);
      expect((await h.call('POST', `/orders/${placed.id}/shipment`)).status).toBe(401);
      expect((await h.api(other, 'owner', 'POST', `/orders/${placed.id}/shipment`)).status).toBe(404);
      expect((await h.api(t, 'owner', 'POST', '/orders/ord_no_existe/shipment')).status).toBe(404);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/shipment`)).body['code']).toBe('trial_expired');
      expect(h.providers.callsTo('servientrega', '/shipments')).toHaveLength(0);
    });
  });

  describe('factura electrónica (POST /orders/{id}/invoice)', () => {
    it('emite la factura con Alegra para un pedido pagado y la deja en el pedido; una factura emitida no se repite', async () => {
      const t = await roomy();
      const alegra = await connect(t, alegraBody());
      const placed = await order(t, { paymentStatus: 'paid' });
      const created = await h.api(t, 'admin', 'POST', `/orders/${placed.id}/invoice`);
      expect(created.status).toBe(201);
      expect(created.body['invoice']).toMatchObject({ integrationId: alegra['id'], provider: 'alegra', status: 'issued', rejectionReason: null });
      expect(String(Object(created.body['invoice'])['number'])).toMatch(/^FE-/);
      expect(String(Object(created.body['invoice'])['documentUrl'])).toMatch(/^https:\/\//);
      expect((await orderView(t, placed.id))['invoice']).toMatchObject({ status: 'issued' });
      const again = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`);
      expect([again.status, again.body['code']]).toEqual([409, 'invoice_exists']);
      expect(h.providers.callsTo('alegra', '/invoices')).toHaveLength(1);
    });

    it('solo con pago aprobado (409 order_not_eligible), solo owner y admin, y sin proveedor 409', async () => {
      const t = await roomy();
      const withoutProvider = await order(t, { paymentStatus: 'paid' });
      expect((await h.api(t, 'owner', 'POST', `/orders/${withoutProvider.id}/invoice`)).body['code']).toBe('integration_not_connected');
      await connect(t, alegraBody());
      for (const paymentStatus of ['pending', 'pay_on_delivery', 'failed', 'refunded']) {
        const placed = await order(t, { paymentStatus });
        expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`)).body['code'], paymentStatus).toBe('order_not_eligible');
      }
      const paid = await order(t, { paymentStatus: 'paid' });
      for (const role of ['agent', 'viewer'] as const) expect((await h.api(t, role, 'POST', `/orders/${paid.id}/invoice`)).status, role).toBe(403);
      expect(h.providers.callsTo('alegra', '/invoices')).toHaveLength(0);
    });

    it('Siigo: el estado de la DIAN decide emitida, pendiente o rechazada; la idempotencia viaja en cada intento', async () => {
      const t = await roomy();
      await connect(t, siigoBody());
      const accepted = await order(t, { paymentStatus: 'paid' });
      const issued = await h.api(t, 'owner', 'POST', `/orders/${accepted.id}/invoice`);
      expect(issued.body['invoice']).toMatchObject({ provider: 'siigo', status: 'issued' });
      expect(String(Object(issued.body['invoice'])['number'])).toMatch(/^FV-1-/);
      const call = h.providers.callsTo('siigo', '/v1/invoices')[0];
      expect(call?.headers['idempotency-key']).toMatch(/^[A-Za-z0-9]{1,30}$/);
      expect(call?.headers['partner-id']).toBe(h.providers.partnerId);
      expect(call?.body).toMatchObject({ stamp: { send: true } });

      h.providers.siigoStamp = 'Draft';
      const draft = await order(t, { paymentStatus: 'paid' });
      expect((await h.api(t, 'owner', 'POST', `/orders/${draft.id}/invoice`)).body['invoice']).toMatchObject({ status: 'pending' });
      expect((await h.api(t, 'owner', 'POST', `/orders/${draft.id}/invoice`)).body['code']).toBe('invoice_exists');
    });

    it('un rechazo es 422 invoice_rejected con el motivo en claro, queda en el pedido y se reenvía con el mismo endpoint (intento nuevo, historial)', async () => {
      const t = await roomy();
      await connect(t, alegraBody());
      const placed = await order(t, { paymentStatus: 'paid' });
      await h.patchDoc('orders', placed.id, { 'shippingAddress.addressLine': 'Calle sin datos fiscales' });
      const rejected = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`);
      expect([rejected.status, rejected.body['code']]).toEqual([422, 'invoice_rejected']);
      expect(String(rejected.body['message'])).toBe('Faltan datos fiscales del comprador o del negocio. Complétalos y reintenta.');
      expect((await orderView(t, placed.id))['invoice']).toMatchObject({ status: 'rejected', number: null, documentUrl: null, rejectionReason: rejected.body['message'] });

      await h.patchDoc('orders', placed.id, { 'shippingAddress.addressLine': 'Calle 1 # 2-3' });
      const retried = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`);
      expect(retried.status).toBe(201);
      expect(retried.body['invoice']).toMatchObject({ status: 'issued', rejectionReason: null });
      const attempts = Object(await h.docById('orders', placed.id))['invoiceAttempts'];
      expect(Array.isArray(attempts) && attempts.map((attempt) => Object(attempt)['status'])).toEqual(['rejected', 'issued']);
    });

    it('Siigo rechazada por la DIAN se reintenta con otra clave de idempotencia', async () => {
      const t = await roomy();
      await connect(t, siigoBody());
      const placed = await order(t, { paymentStatus: 'paid' });
      h.providers.siigoStamp = 'Rejected';
      expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`)).body['code']).toBe('invoice_rejected');
      h.clock.advanceMinutes(1);
      h.providers.siigoStamp = 'Accepted';
      expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`)).status).toBe(201);
      const keys = h.providers.callsTo('siigo', '/v1/invoices').map((call) => call.headers['idempotency-key']);
      expect(keys).toHaveLength(2);
      expect(keys[0]).not.toBe(keys[1]);
    });

    it('con dos proveedores conectados hay que elegir; el proveedor que no responde deja la conexión con error', async () => {
      const t = await roomy();
      const alegra = await connect(t, alegraBody());
      await connect(t, siigoBody());
      const placed = await order(t, { paymentStatus: 'paid' });
      const ambiguous = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`);
      expect(ambiguous.status).toBe(422);
      h.providers.down = true;
      const down = await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`, { integrationId: String(alegra['id']) });
      expect([down.status, down.body['code']]).toEqual([502, 'provider_error']);
      expect(await integrationDoc(String(alegra['id']))).toMatchObject({ status: 'sync_error', lastErrorCode: 'provider_unavailable' });
      expect((await orderView(t, placed.id))['invoice']).toBeNull();
    });

    it('dos peticiones a la vez emiten una sola factura', async () => {
      const t = await roomy();
      await connect(t, alegraBody());
      const placed = await order(t, { paymentStatus: 'paid' });
      h.providers.delayMs = 250;
      const results = await Promise.all([h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`), h.api(t, 'admin', 'POST', `/orders/${placed.id}/invoice`)]);
      expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
      expect(h.providers.callsTo('alegra', '/invoices')).toHaveLength(1);
    });

    it('cada negocio factura solo lo suyo y la prueba vencida responde 402', async () => {
      const t = await roomy();
      const other = await roomy();
      await connect(t, alegraBody());
      const placed = await order(t, { paymentStatus: 'paid' });
      expect((await h.api(other, 'owner', 'POST', `/orders/${placed.id}/invoice`)).status).toBe(404);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      expect((await h.api(t, 'owner', 'POST', `/orders/${placed.id}/invoice`)).body['code']).toBe('trial_expired');
    });
  });
});
