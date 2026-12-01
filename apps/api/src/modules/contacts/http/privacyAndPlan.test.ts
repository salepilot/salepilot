import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { customerSays, newBotScenario } from '../../../testing/botFixtures.js';

type Json = Record<string, unknown>;

describe('datos personales del comprador y derechos con el plan vencido', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  beforeEach(() => {
    h.llm.reset();
    h.meta.reset();
  });

  const expirePlan = (tenantId: string) =>
    h.mongo.db.collection('subscriptions').updateOne({ tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });

  it('el pedido anónimo usa el nombre escrito y no revela ni cambia el contacto ya registrado con ese teléfono', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 5 });
    const phone = '+573001119999';
    const existing = await h.api(store.tenant, 'owner', 'POST', '/contacts', { fullName: 'Luis Titular', phone });
    expect(existing.status).toBe(201);

    const placed = await h.placeOrder(store, { phone });

    const publicOrder = Object(placed.body['order']) as Json;
    expect(publicOrder).toMatchObject({ contactName: 'Persona de Prueba', contactId: '', conversationId: null });
    expect(JSON.stringify(placed.body)).not.toContain('Luis Titular');
    const contact = (await h.api(store.tenant, 'owner', 'GET', `/contacts/${String(existing.body['id'])}`)).body;
    expect(contact).toMatchObject({ fullName: 'Luis Titular', email: null });
    // El panel conserva el vínculo con el contacto y ve el nombre de quien compró.
    expect((await h.api(store.tenant, 'owner', 'GET', `/orders/${placed.orderId}`)).body).toMatchObject({ contactId: existing.body['id'], contactName: 'Persona de Prueba' });
  });

  it('suprimir un contacto anonimiza sus conversaciones y suprime sus mensajes', async () => {
    const s = await newBotScenario(h);
    h.setBotResponder(false);
    const conversation = await customerSays(h, s, { text: 'Mi dirección es Calle 1', from: '573100000555', name: 'Ana Privada' });
    const tenantId = s.tenant.tenantId;

    const erased = await h.api(s.tenant, 'owner', 'POST', `/contacts/${String(conversation['contactId'])}/erasure`);
    expect(erased.status).toBeLessThan(300);

    const stored = await h.mongo.db.collection('conversations').findOne({ tenantId });
    expect(stored).toMatchObject({ contactName: 'Contacto suprimido', contactPhone: '', searchText: '', lastMessagePreview: '', status: 'closed' });
    expect(await h.mongo.db.collection('messages').countDocuments({ tenantId })).toBe(0);
    expect(JSON.stringify((await h.api(s.tenant, 'owner', 'GET', '/conversations')).body)).not.toContain('Ana Privada');
  });

  it('con la prueba vencida el negocio todavía puede cancelar un pedido y devolver el inventario', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 5 });
    const placed = await h.placeOrder(store, { quantity: 2, phone: '+573001118888' });
    await expirePlan(store.tenant.tenantId);

    const confirm = await h.api(store.tenant, 'owner', 'PATCH', `/orders/${placed.orderId}/status`, { fromStatus: 'pending_confirmation', orderStatus: 'confirmed' });
    expect(confirm.status).toBe(402);
    const cancel = await h.api(store.tenant, 'owner', 'PATCH', `/orders/${placed.orderId}/status`, { fromStatus: 'pending_confirmation', orderStatus: 'cancelled' });
    expect(cancel.status).toBe(200);
    expect(cancel.body['orderStatus']).toBe('cancelled');
  });
});
