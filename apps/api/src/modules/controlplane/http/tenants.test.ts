import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness, type TestTenant } from '../../../testing/harness.js';
import { bogotaDayOf } from '../domain/metrics.js';
import { maskEmail } from '../domain/tenants.js';

describe('enmascarado del correo del propietario', () => {
  it('deja la primera letra y el dominio', () => {
    expect(maskEmail('marvin@ejemplo.co')).toBe('m***@ejemplo.co');
    expect(maskEmail('a@b.co')).toBe('a***@b.co');
  });
  it('sin correo válido devuelve null', () => {
    expect(maskEmail(null)).toBeNull();
    expect(maskEmail('sin-arroba')).toBeNull();
    expect(maskEmail('@dominio.co')).toBeNull();
    expect(maskEmail('persona@')).toBeNull();
  });
});

describe('Negocios del Control Plane (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  const ip = (): string => `10.77.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });
  let keySeq = 0;
  const key = (): string => `tenants-test-key-${String((keySeq += 1)).padStart(8, '0')}`;
  const REASON = 'Pagos en disputa con la pasarela';

  const signIn = async (role: CpRole = 'SUPER_ADMIN', scopes?: Array<{ kind: 'tenant'; tenantId: string }>) => {
    const account = await h.newCpAccount({ role, ...(scopes ? { scopes } : {}) });
    return { account, ...(await h.cpLogin(account, ip())) };
  };
  const list = (token: string, query = '') => h.call('GET', `/cp/tenants${query}`, undefined, bearer(token), ip());
  const get = (token: string, id: string) => h.call('GET', `/cp/tenants/${id}`, undefined, bearer(token), ip());
  const suspend = (token: string, id: string, reason: string = REASON, idempotencyKey: string = key()) =>
    h.call('POST', `/cp/tenants/${id}/suspend`, { reason }, { ...bearer(token), 'idempotency-key': idempotencyKey }, ip());
  const activate = (token: string, id: string, reason: string = REASON, idempotencyKey: string = key()) =>
    h.call('POST', `/cp/tenants/${id}/activate`, { reason }, { ...bearer(token), 'idempotency-key': idempotencyKey }, ip());
  const auditOf = async (token: string, action: string, tenantId: string): Promise<unknown[]> => {
    const res = await h.call('GET', `/cp/audit?action=${action}&tenantId=${tenantId}`, undefined, bearer(token), ip());
    return Array.isArray(res.body['items']) ? res.body['items'] : [];
  };
  const itemsOf = (body: Record<string, unknown>): Array<Record<string, unknown>> =>
    Array.isArray(body['items']) ? body['items'].map((item) => Object(item)) : [];

  let alpha: TestTenant;
  let bravo: TestTenant;
  let charlie: TestTenant;

  const named = async (name: string, createdAt: string): Promise<TestTenant> => {
    const tenant = await h.newTenant({ users: true });
    await h.patchDoc('tenants', tenant.tenantId, { name, createdAt: new Date(createdAt) });
    return tenant;
  };

  beforeAll(async () => {
    h = await startHarness();
    alpha = await named('Alfa Moda', '2026-01-01T00:00:00Z');
    bravo = await named('Bravo Calzado', '2026-02-01T00:00:00Z');
    charlie = await named('Charlie Hogar', '2026-03-01T00:00:00Z');
    // Alfa tiene un pedido abierto y uno ya entregado: solo el abierto cuenta.
    await h.seedOrder(alpha.tenantId, { orderStatus: 'confirmed' });
    await h.seedOrder(alpha.tenantId, { orderStatus: 'delivered' });
  });
  afterAll(async () => {
    await h.stop();
  });

  describe('permisos', () => {
    it('sin sesión, 401', async () => {
      expect((await h.call('GET', '/cp/tenants', undefined, {}, ip())).status).toBe(401);
      expect((await h.call('GET', `/cp/tenants/${alpha.tenantId}`, undefined, {}, ip())).status).toBe(401);
      expect((await h.call('POST', `/cp/tenants/${alpha.tenantId}/suspend`, { reason: REASON }, { 'idempotency-key': key() }, ip())).status).toBe(401);
    });

    it('DESIGN_ADMIN no tiene tenant:read: 403 en lista y ficha', async () => {
      const design = await signIn('DESIGN_ADMIN');
      expect((await list(design.accessToken)).status).toBe(403);
      expect((await get(design.accessToken, alpha.tenantId)).status).toBe(403);
    });

    it('OPS_ADMIN lee pero no suspende ni reactiva: 403 y el negocio no cambia', async () => {
      const ops = await signIn('OPS_ADMIN');
      expect((await list(ops.accessToken)).status).toBe(200);
      expect((await get(ops.accessToken, alpha.tenantId)).status).toBe(200);
      expect((await suspend(ops.accessToken, alpha.tenantId)).status).toBe(403);
      expect((await activate(ops.accessToken, alpha.tenantId)).status).toBe(403);
      expect((await get(ops.accessToken, alpha.tenantId)).body['status']).toBe('trial');
    });
  });

  describe('GET /cp/tenants', () => {
    it('devuelve negocios con agregados y sin datos de personas', async () => {
      const root = await signIn();
      const res = await list(root.accessToken, '?sort=name&dir=asc');
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ page: 1, pageSize: 25 });
      const first = itemsOf(res.body).find((item) => item['id'] === alpha.tenantId);
      expect(first).toMatchObject({
        name: 'Alfa Moda',
        status: 'trial',
        usersCount: 4,
        openOrdersCount: 1,
        suspendedAt: null,
        suspendedReason: null,
        suspendedByRole: null,
      });
      expect(String(first?.['ownerContactMasked'])).toMatch(/^o\*\*\*@/);
      expect(res.raw).not.toContain(alpha.emails.owner);
      expect(res.raw).not.toContain('Persona owner');
    });

    it('busca por nombre sin distinguir mayúsculas ni tomar la búsqueda como expresión regular', async () => {
      const root = await signIn();
      const byName = await list(root.accessToken, '?q=bRaVo');
      expect(byName.body['total']).toBe(1);
      expect(itemsOf(byName.body)[0]?.['id']).toBe(bravo.tenantId);
      expect((await list(root.accessToken, `?q=${encodeURIComponent('.*')}`)).body['total']).toBe(0);
    });

    it('ordena en el servidor sobre todo el resultado y pagina con total honesto', async () => {
      const root = await signIn();
      const named = async (query: string): Promise<string[]> => itemsOf((await list(root.accessToken, query)).body).map((item) => String(item['name']));
      expect(await named('?sort=name&dir=asc&pageSize=3')).toEqual(['Alfa Moda', 'Bravo Calzado', 'Charlie Hogar']);
      expect(await named('?sort=createdAt&dir=desc&pageSize=3')).toEqual(['Charlie Hogar', 'Bravo Calzado', 'Alfa Moda']);
      const page2 = await list(root.accessToken, '?sort=name&dir=asc&pageSize=2&page=2');
      expect(page2.body).toMatchObject({ page: 2, pageSize: 2, total: 3 });
      expect(await named('?sort=name&dir=asc&pageSize=2&page=2')).toEqual(['Charlie Hogar']);
    });

    it('filtra por estado y valida los parámetros (422)', async () => {
      const root = await signIn();
      expect((await list(root.accessToken, '?status=suspended')).body['total']).toBe(0);
      expect((await list(root.accessToken, '?status=trial')).body['total']).toBe(3);
      for (const query of ['?status=otro', '?sort=otro', '?dir=otro', '?page=0', '?pageSize=101', `?q=${'x'.repeat(101)}`]) {
        expect((await list(root.accessToken, query)).status, query).toBe(422);
      }
    });

    it('una cuenta limitada a un negocio solo ve ese', async () => {
      const limited = await signIn('OPS_ADMIN', [{ kind: 'tenant', tenantId: bravo.tenantId }]);
      const res = await list(limited.accessToken);
      expect(res.body['total']).toBe(1);
      expect(itemsOf(res.body)[0]?.['id']).toBe(bravo.tenantId);
      expect((await get(limited.accessToken, bravo.tenantId)).status).toBe(200);
      expect((await get(limited.accessToken, alpha.tenantId)).status).toBe(403);
    });
  });

  describe('GET /cp/tenants/{id}', () => {
    it('200 con la ficha y 404 si no existe (distinto de 403)', async () => {
      const root = await signIn();
      const ok = await get(root.accessToken, alpha.tenantId);
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({ id: alpha.tenantId, name: 'Alfa Moda', openOrdersCount: 1 });
      expect((await get(root.accessToken, 'ten_inexistente')).status).toBe(404);
    });
  });

  describe('suspender y reactivar', () => {
    it('suspende con motivo: estado, auditoría, sesiones cerradas, panel y tienda sin acceso; al reactivar todo vuelve', async () => {
      const root = await signIn();
      const tenant = await named('Delta Deportes', '2026-04-01T00:00:00Z');
      const store = await h.newStore(tenant);
      expect((await h.call('POST', '/auth/login', { email: tenant.emails.owner, password: TEST_PASSWORD }, {}, ip())).status).toBe(200);
      expect((await h.api(tenant, 'owner', 'GET', '/store-settings')).status).toBe(200);
      expect((await h.shop(store, 'GET', '/config')).status).toBe(200);

      const done = await suspend(root.accessToken, tenant.tenantId);
      expect(done.status).toBe(200);
      expect(done.body).toMatchObject({ id: tenant.tenantId, status: 'suspended', suspendedReason: REASON, suspendedByRole: 'SUPER_ADMIN' });
      expect(typeof done.body['suspendedAt']).toBe('string');
      // Solo el rol: ni el id ni el correo de la cuenta que actuó salen en la respuesta.
      expect(done.raw).not.toContain(root.account.id);
      expect(done.raw).not.toContain(root.account.email);
      expect((await get(root.accessToken, tenant.tenantId)).body).toMatchObject({ status: 'suspended', suspendedReason: REASON });

      // Panel: llamadas autenticadas y login fallan con la cuenta no operativa, sin revelar el motivo.
      const panel = await h.api(tenant, 'owner', 'GET', '/store-settings');
      expect(panel.status).toBe(403);
      expect(panel.body['code']).toBe('account_not_operational');
      const login = await h.call('POST', '/auth/login', { email: tenant.emails.owner, password: TEST_PASSWORD }, {}, ip());
      expect(login.status).toBe(403);
      expect(login.body['code']).toBe('account_not_operational');
      expect(login.raw).not.toContain(REASON);

      // Tienda: 503 «temporalmente no disponible» con el canal del vendedor, sin compra.
      const shop = await h.shop(store, 'GET', '/config');
      expect(shop.status).toBe(503);
      expect(shop.body['code']).toBe('store_suspended');
      expect(Object(shop.body['details'])['seller']).toMatchObject({ name: expect.any(String), supportEmail: expect.any(String), phone: expect.any(String) });
      expect((await h.shop(store, 'POST', '/carts', {})).status).toBe(503);

      // Un registro de auditoría, con el motivo y sin datos de personas.
      const audit = await auditOf(root.accessToken, 'tenant.suspend', tenant.tenantId);
      expect(audit).toHaveLength(1);
      expect(audit[0]).toMatchObject({ action: 'tenant.suspend', reason: REASON, resource: { type: 'tenant', id: tenant.tenantId } });
      expect(JSON.stringify(audit)).not.toContain(tenant.emails.owner);

      // Reactivar: todo vuelve.
      const back = await activate(root.accessToken, tenant.tenantId, 'Pagos regularizados con la pasarela');
      expect(back.status).toBe(200);
      expect(back.body).toMatchObject({ status: 'trial', suspendedAt: null, suspendedReason: null, suspendedByRole: null });
      expect((await h.api(tenant, 'owner', 'GET', '/store-settings')).status).toBe(200);
      expect((await h.call('POST', '/auth/login', { email: tenant.emails.owner, password: TEST_PASSWORD }, {}, ip())).status).toBe(200);
      expect((await h.shop(store, 'GET', '/config')).status).toBe(200);
      expect(await auditOf(root.accessToken, 'tenant.activate', tenant.tenantId)).toHaveLength(1);
    });

    it('suspender cierra las sesiones (refresh tokens) del negocio', async () => {
      const root = await signIn();
      const tenant = await named('Eco Muebles', '2026-04-02T00:00:00Z');
      await h.call('POST', '/auth/login', { email: tenant.emails.owner, password: TEST_PASSWORD }, {}, ip());
      expect(await h.countDocs('refresh_tokens', { tenantId: tenant.tenantId, revokedAt: null })).toBeGreaterThan(0);
      expect((await suspend(root.accessToken, tenant.tenantId)).status).toBe(200);
      expect(await h.countDocs('refresh_tokens', { tenantId: tenant.tenantId, revokedAt: null })).toBe(0);
    });

    it('409 si el estado ya cambió; reactivar uno activo también es 409', async () => {
      const root = await signIn();
      const tenant = await named('Foco Luz', '2026-04-03T00:00:00Z');
      expect((await activate(root.accessToken, tenant.tenantId)).status).toBe(409);
      expect((await suspend(root.accessToken, tenant.tenantId)).status).toBe(200);
      const again = await suspend(root.accessToken, tenant.tenantId);
      expect(again.status).toBe(409);
      expect(again.body['code']).toBe('tenant_state_conflict');
      expect(await auditOf(root.accessToken, 'tenant.suspend', tenant.tenantId)).toHaveLength(1);
    });

    it('422 con motivo corto, largo o vacío; 404 si el negocio no existe; el estado no cambia', async () => {
      const root = await signIn();
      const tenant = await named('Gama Tech', '2026-04-04T00:00:00Z');
      for (const reason of ['corto', '         ', 'x'.repeat(501)]) {
        expect((await suspend(root.accessToken, tenant.tenantId, reason)).status, reason.slice(0, 8)).toBe(422);
      }
      expect((await get(root.accessToken, tenant.tenantId)).body['status']).toBe('trial');
      expect((await suspend(root.accessToken, 'ten_inexistente')).status).toBe(404);
      expect((await activate(root.accessToken, 'ten_inexistente')).status).toBe(404);
    });

    it('exige Idempotency-Key (422) y una misma clave no repite el efecto ni la auditoría', async () => {
      const root = await signIn();
      const tenant = await named('Halo Spa', '2026-04-05T00:00:00Z');
      const noKey = await h.call('POST', `/cp/tenants/${tenant.tenantId}/suspend`, { reason: REASON }, bearer(root.accessToken), ip());
      expect(noKey.status).toBe(422);
      const repeated = key();
      const first = await suspend(root.accessToken, tenant.tenantId, REASON, repeated);
      const second = await suspend(root.accessToken, tenant.tenantId, REASON, repeated);
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body).toEqual(first.body);
      expect(await auditOf(root.accessToken, 'tenant.suspend', tenant.tenantId)).toHaveLength(1);
      expect((await suspend(root.accessToken, tenant.tenantId, 'Otro motivo distinto del anterior', repeated)).status).toBe(409);
    });

    it('dos suspensiones simultáneas: una gana (200) y la otra recibe 409; un solo registro', async () => {
      const root = await signIn();
      const tenant = await named('Iris Flores', '2026-04-06T00:00:00Z');
      const [a, b] = await Promise.all([suspend(root.accessToken, tenant.tenantId), suspend(root.accessToken, tenant.tenantId)]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);
      expect(await auditOf(root.accessToken, 'tenant.suspend', tenant.tenantId)).toHaveLength(1);
    });

    it('una cuenta limitada a otro negocio no puede suspender (403)', async () => {
      const limited = await signIn('SUPER_ADMIN', [{ kind: 'tenant', tenantId: bravo.tenantId }]);
      expect((await suspend(limited.accessToken, charlie.tenantId)).status).toBe(403);
      expect((await get(limited.accessToken, charlie.tenantId)).status).toBe(403);
    });
  });

  describe('estado en el dashboard', () => {
    it('cpMetricsOverview cuenta como suspendido solo al suspendido de forma explícita', async () => {
      const root = await signIn();
      const tenant = await named('Jade Joyas', '2026-04-07T00:00:00Z');
      expect((await suspend(root.accessToken, tenant.tenantId)).status).toBe(200);
      // El día de las métricas es el de Bogotá (como en el servidor): con UTC la prueba fallaba entre las 7 pm y la medianoche.
      const today = bogotaDayOf(h.clock.now());
      const res = await h.call('GET', `/cp/metrics/overview?from=${today}&to=${today}&status=suspended`, undefined, bearer(root.accessToken), ip());
      expect(res.status).toBe(200);
      expect(Object(res.body['kpis'])['suspendedTenants']).toBeGreaterThanOrEqual(1);
      expect(Object(res.body['kpis'])['activeTenants']).toBe(0);
    });
  });
});
