import type { Db, Document } from 'mongodb';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { defaultBotConfig } from '../../modules/bot/domain/defaults.js';
import { createMongoBotStore } from '../../modules/bot/infrastructure/mongoBotStore.js';
import { createMongoCartStore } from '../../modules/cart/infrastructure/mongoCartStore.js';
import { GLOBAL_COLLECTIONS, TenantScopeError, globalCollection, tenantCollection } from './tenantCollection.js';

/**
 * Aislamiento por tenant (R1). Por cada módulo de negocio, sobre sus colecciones reales, el tenant B no ve, no edita y
 * no borra lo del tenant A, ni siquiera con filtros que intentan nombrar a A. Después se comprueban dos repositorios reales.
 */
const MODULE_COLLECTIONS: Record<string, readonly string[]> = {
  catalog: ['catalog_products', 'catalog_categories', 'catalog_collections', 'catalog_inventory_events'],
  cart: ['carts', 'checkouts'],
  orders: ['orders'],
  bot: ['bot_configs', 'bot_config_versions', 'bot_config_guidance'],
  store: ['store_settings', 'store_appearance_versions', 'store_media', 'store_appearance_guidance'],
  channels: ['channels'],
  conversations: ['conversations', 'messages'],
  contacts: ['contacts'],
  team: ['memberships', 'refresh_tokens', 'team_invitations'],
  payments: ['payment_providers', 'payment_attempts', 'payment_incidents', 'payment_refunds'],
  plans: ['subscriptions'],
};

interface Doc {
  _id: string;
  tenantId: string;
  status?: string;
  label?: string;
}

const A = 'tnt_a';
const B = 'tnt_b';

describe('aislamiento por tenant (Mongo en memoria)', { timeout: 120_000 }, () => {
  let server: MongoMemoryServer | undefined;
  let client: MongoClient | undefined;
  let db: Db;

  // Con TEST_MONGODB_URI se usa ese servidor (p. ej. donde no arranca mongod) con una base temporal que se borra al terminar.
  const externalUri = process.env['TEST_MONGODB_URI'];

  beforeAll(async () => {
    if (externalUri) {
      client = await MongoClient.connect(externalUri);
      db = client.db(`salepilot_isolation_${Date.now()}`);
      return;
    }
    server = await MongoMemoryServer.create();
    client = await MongoClient.connect(server.getUri());
    db = client.db('isolation');
  });
  afterAll(async () => {
    if (externalUri) await db?.dropDatabase();
    await client?.close();
    await server?.stop();
  });

  for (const [moduleName, names] of Object.entries(MODULE_COLLECTIONS)) {
    describe(`módulo ${moduleName}`, () => {
      for (const name of names) {
        it(`${name}: el tenant B no ve, no edita y no borra lo del A`, async () => {
          const raw = db.collection<Doc>(name);
          await raw.deleteMany({});
          await raw.insertOne({ _id: `${name}-a`, tenantId: A, status: 'open', label: 'de A' });

          const b = tenantCollection<Doc>(db, name).forTenant(B);

          expect(await b.find({}).toArray()).toEqual([]);
          expect(await b.findOne({ _id: `${name}-a` })).toBeNull();
          expect(await b.countDocuments({})).toBe(0);
          // Un filtro que nombra al tenant A no lo sustituye.
          expect(await b.findOne({ tenantId: A })).toBeNull();
          expect(await b.find({ $or: [{ tenantId: A }, { label: 'de A' }] }).toArray()).toEqual([]);

          expect((await b.updateOne({ _id: `${name}-a` }, { $set: { label: 'robado' } })).matchedCount).toBe(0);
          expect((await b.updateMany({}, { $set: { label: 'robado' } })).matchedCount).toBe(0);
          expect(await b.findOneAndUpdate({ _id: `${name}-a` }, { $set: { label: 'robado' } }, { returnDocument: 'after' })).toBeNull();
          expect((await b.replaceOne({ _id: `${name}-a` }, { tenantId: B, label: 'robado' })).matchedCount).toBe(0);
          expect(await b.findOneAndDelete({ _id: `${name}-a` })).toBeNull();
          expect((await b.deleteOne({ _id: `${name}-a` })).deletedCount).toBe(0);
          expect((await b.deleteMany({})).deletedCount).toBe(0);
          expect(await b.aggregate([{ $group: { _id: null, total: { $sum: 1 } } }]).toArray()).toEqual([]);

          expect(await raw.findOne({ _id: `${name}-a` })).toEqual({ _id: `${name}-a`, tenantId: A, status: 'open', label: 'de A' });
        });

        it(`${name}: la inserción fija el tenant del alcance y el A sigue viendo lo suyo`, async () => {
          const raw = db.collection<Doc>(name);
          await raw.deleteMany({});
          const a = tenantCollection<Doc>(db, name).forTenant(A);
          const b = tenantCollection<Doc>(db, name).forTenant(B);

          // Aunque el documento diga que es de A, B lo escribe como suyo.
          await b.insertOne({ _id: `${name}-b`, tenantId: A, label: 'de B' });
          expect(await raw.findOne({ _id: `${name}-b` })).toMatchObject({ tenantId: B });
          expect(await a.findOne({ _id: `${name}-b` })).toBeNull();
          expect(await a.countDocuments({})).toBe(0);
          expect(await b.countDocuments({})).toBe(1);
        });
      }
    });
  }

  it('rechaza reescribir el tenantId, las etapas que salen del alcance y un tenantId vacío', async () => {
    const col = tenantCollection<Document>(db, 'orders');
    const a = col.forTenant(A);
    expect(() => a.updateOne({}, { $set: { tenantId: B } })).toThrow(TenantScopeError);
    expect(() => a.updateOne({}, { $unset: { tenantId: '' } })).toThrow(TenantScopeError);
    expect(() => a.aggregate([{ $lookup: { from: 'users', localField: 'a', foreignField: 'b', as: 'x' } }])).toThrow(TenantScopeError);
    expect(() => col.forTenant('')).toThrow(TenantScopeError);
  });

  it('una colección global no se acota y una de negocio no se abre como global', () => {
    for (const name of GLOBAL_COLLECTIONS) expect(() => tenantCollection<Doc>(db, name)).toThrow(TenantScopeError);
    expect(() => globalCollection<Document>(db, 'orders_x')).toThrow(TenantScopeError);
    expect(() => globalCollection<Document>(db, 'catalog_products')).toThrow(TenantScopeError);
    expect(() => tenantCollection<Document>(db, 'orders').crossTenantRead('  ')).toThrow(TenantScopeError);
  });

  describe('repositorios reales', () => {
    // Las pruebas de arriba dejan documentos de B en estas colecciones: cada repositorio parte de cero.
    beforeEach(async () => {
      for (const name of ['carts', 'bot_configs', 'bot_config_versions', 'bot_config_guidance']) await db.collection(name).deleteMany({});
    });

    it('cart: el carrito del A no se lee ni se toca desde el B', async () => {
      const store = createMongoCartStore(db);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 3_600_000);
      await store.insert({ id: 'cart_1', tenantId: A, rev: 0, lines: [], createdAt: now, updatedAt: now, expiresAt });

      expect(await store.find(B, 'cart_1', now)).toBeNull();
      expect(await store.touch(B, 'cart_1', now, expiresAt)).toBeNull();
      expect(await store.saveLines(B, 'cart_1', 0, [], now, expiresAt)).toBe('gone');
      expect(await store.find(A, 'cart_1', now)).toMatchObject({ id: 'cart_1', tenantId: A, rev: 0 });
    });

    it('bot: la configuración del A no se lee ni se cambia desde el B', async () => {
      const store = createMongoBotStore(db);
      const now = new Date();
      const initial = await store.ensure({
        tenantId: A,
        revision: 1,
        publishedRevision: 0,
        draft: defaultBotConfig(),
        published: defaultBotConfig(),
        publishedVersionId: null,
        publishedAt: null,
        status: 'paused',
        statusUpdatedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      expect(initial.tenantId).toBe(A);

      expect(await store.find(B)).toBeNull();
      expect(await store.saveDraft(B, defaultBotConfig(), 1, now)).toBe('missing');
      expect(await store.setStatus(B, 'active', now)).toBe('missing');
      expect(await store.listVersions(B)).toEqual([]);
      expect((await store.find(A))?.status).toBe('paused');
    });
  });
});

