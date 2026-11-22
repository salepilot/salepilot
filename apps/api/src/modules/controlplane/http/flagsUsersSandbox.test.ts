import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';

describe('Flags, Usuarios, Auditoría y Sandbox del Control Plane (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  const ip = (): string => `10.89.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });
  let keySeq = 0;
  const key = (): string => `fus-test-key-${String((keySeq += 1)).padStart(8, '0')}`;
  const REASON = 'Pruebas de la sección con motivo válido';
  const FLAG = 'bookings.waitlist';

  const signIn = async (role: CpRole = 'SUPER_ADMIN') => {
    const account = await h.newCpAccount({ role });
    return h.cpLogin(account, ip());
  };
  const items = (body: Record<string, unknown>): Array<Record<string, unknown>> =>
    Array.isArray(body['items']) ? body['items'].map((item) => Object(item)) : [];
  const putFlag = (token: string, flag: string, body: unknown, version: number | null, idem: string = key()) =>
    h.call('PUT', `/cp/flags/${flag}`, body, { ...bearer(token), 'idempotency-key': idem, ...(version === null ? {} : { 'if-match': `"${version}"` }) }, ip());

  let tenant: TestTenant;
  beforeAll(async () => {
    h = await startHarness();
    tenant = await h.newTenant({ users: true });
  });
  afterAll(async () => {
    await h.stop();
  });

  describe('flags', () => {
    it('sin sesión 401; DESIGN_ADMIN sin flags:read, 403', async () => {
      expect((await h.call('GET', '/cp/flags', undefined, {}, ip())).status).toBe(401);
      const design = await signIn('DESIGN_ADMIN');
      expect((await h.call('GET', '/cp/flags', undefined, bearer(design.accessToken), ip())).status).toBe(403);
    });

    it('lista el catálogo con versión 0; cambiar exige motivo, versión y deja auditoría', async () => {
      const root = await signIn();
      const list = await h.call('GET', '/cp/flags', undefined, bearer(root.accessToken), ip());
      expect(list.status).toBe(200);
      const flag = items(list.body).find((item) => item['key'] === FLAG);
      expect(flag).toMatchObject({ enabled: false, version: 0, overrides: [] });

      expect((await putFlag(root.accessToken, FLAG, { enabled: true, overrides: [], reason: 'corto' }, 0)).status).toBe(422);
      expect((await putFlag(root.accessToken, FLAG, { enabled: true, overrides: [], reason: REASON }, null)).status).toBe(428);
      expect((await putFlag(root.accessToken, 'no.existe', { enabled: true, overrides: [], reason: REASON }, 0)).status).toBe(404);

      const idem = key();
      const body = { enabled: true, overrides: [{ scope: { kind: 'tenant', id: tenant.tenantId }, enabled: false }], reason: REASON };
      const saved = await putFlag(root.accessToken, FLAG, body, 0, idem);
      expect(saved.status).toBe(200);
      expect(saved.body).toMatchObject({ key: FLAG, enabled: true, version: 1 });
      // Repetir la misma clave devuelve lo mismo sin duplicar el efecto.
      expect((await putFlag(root.accessToken, FLAG, body, 0, idem)).body['version']).toBe(1);
      // Versión vieja: 409.
      const stale = await putFlag(root.accessToken, FLAG, { enabled: false, overrides: [], reason: REASON }, 0);
      expect(stale.status).toBe(409);
      expect(stale.body['code']).toBe('version_conflict');

      const audit = await h.call('GET', `/cp/audit?action=flags.set`, undefined, bearer(root.accessToken), ip());
      expect(items(audit.body).filter((entry) => Object(entry['resource'])['id'] === FLAG)).toHaveLength(1);
    });

    it('OPS_ADMIN lee pero no escribe', async () => {
      const ops = await signIn('OPS_ADMIN');
      expect((await h.call('GET', '/cp/flags', undefined, bearer(ops.accessToken), ip())).status).toBe(200);
      expect((await putFlag(ops.accessToken, FLAG, { enabled: true, overrides: [], reason: REASON }, 1)).status).toBe(403);
    });
  });

  describe('usuarios', () => {
    it('lista con el correo enmascarado y filtra por negocio y búsqueda', async () => {
      const root = await signIn();
      const res = await h.call('GET', `/cp/users?tenantId=${tenant.tenantId}`, undefined, bearer(root.accessToken), ip());
      expect(res.status).toBe(200);
      const rows = items(res.body);
      expect(rows.length).toBe(4);
      for (const row of rows) {
        expect(String(row['emailMasked'])).toMatch(/^.\*\*\*@/);
        expect(JSON.stringify(row)).not.toContain('passwordHash');
      }
      const none = await h.call('GET', '/cp/users?q=zzz-no-existe', undefined, bearer(root.accessToken), ip());
      expect(items(none.body)).toHaveLength(0);
      expect((await h.call('GET', '/cp/users?status=otro', undefined, bearer(root.accessToken), ip())).status).toBe(422);
    });

    it('cambiar el rol exige motivo, no deja sin owner y soporte no otorga admin', async () => {
      const root = await signIn();
      const post = (token: string, userId: string, body: unknown) =>
        h.call('PUT', `/cp/users/${userId}/role`, body, { ...bearer(token), 'idempotency-key': key() }, ip());
      const agent = tenant.userIds.agent;
      expect((await post(root.accessToken, agent, { tenantId: tenant.tenantId, role: 'viewer', reason: 'corto' })).status).toBe(422);
      const ok = await post(root.accessToken, agent, { tenantId: tenant.tenantId, role: 'viewer', reason: REASON });
      expect(ok.status).toBe(200);
      expect(Object(items({ items: ok.body['memberships'] })[0])['role']).toBe('viewer');
      const last = await post(root.accessToken, tenant.userIds.owner, { tenantId: tenant.tenantId, role: 'agent', reason: REASON });
      expect(last.status).toBe(409);
      expect(last.body['code']).toBe('last_owner');
      expect((await post(root.accessToken, 'usr_no_existe', { tenantId: tenant.tenantId, role: 'agent', reason: REASON })).status).toBe(404);
      const support = await signIn('SUPPORT_ADMIN');
      expect((await post(support.accessToken, agent, { tenantId: tenant.tenantId, role: 'admin', reason: REASON })).status).toBe(403);
    });

    it('restablecer el acceso cierra las sesiones y queda en auditoría', async () => {
      const root = await signIn();
      const userId = tenant.userIds.viewer;
      await h.insertDoc('refresh_tokens', { _id: `rt_reset_${userId}`, userId, tenantId: tenant.tenantId, createdAt: new Date(), expiresAt: new Date(Date.now() + 86_400_000), usedAt: null, revokedAt: null });
      const call = (reason: string) =>
        h.call('POST', `/cp/users/${userId}/reset-access`, { reason }, { ...bearer(root.accessToken), 'idempotency-key': key() }, ip());
      expect((await call('corto')).status).toBe(422);
      expect((await call(REASON)).status).toBe(202);
      expect(await h.countDocs('refresh_tokens', { userId, revokedAt: null })).toBe(0);
      const audit = await h.call('GET', '/cp/audit?action=user.reset_access', undefined, bearer(root.accessToken), ip());
      expect(items(audit.body).length).toBeGreaterThan(0);
    });
  });

  describe('auditoría', () => {
    it('es de solo lectura, filtrable y pagina por cursor', async () => {
      const root = await signIn();
      const first = await h.call('GET', '/cp/audit?limit=1', undefined, bearer(root.accessToken), ip());
      expect(first.status).toBe(200);
      expect(items(first.body)).toHaveLength(1);
      expect(typeof first.body['nextCursor']).toBe('string');
      const second = await h.call('GET', `/cp/audit?limit=1&cursor=${String(first.body['nextCursor'])}`, undefined, bearer(root.accessToken), ip());
      expect(items(second.body)[0]?.['id']).not.toBe(items(first.body)[0]?.['id']);
      const design = await signIn('DESIGN_ADMIN');
      expect((await h.call('GET', '/cp/audit', undefined, bearer(design.accessToken), ip())).status).toBe(403);
    });
  });

  describe('sandbox', () => {
    it('salud, escenarios por cuenta y validación de banderas', async () => {
      const dev = await signIn('DEVELOPER');
      const health = await h.call('GET', '/cp/sandbox/health', undefined, bearer(dev.accessToken), ip());
      expect(health.status).toBe(200);
      expect(health.body['status']).toBe('ok');
      expect(items({ items: health.body['checks'] }).map((check) => check['name'])).toEqual(['api', 'database']);

      const get = await h.call('GET', '/cp/sandbox/scenarios', undefined, bearer(dev.accessToken), ip());
      expect(get.body).toMatchObject({ emptyState: false, latencyMs: 0, flagOverrides: {} });
      const next = { emptyState: true, forceError: false, latencyMs: 500, quotaExceeded: false, flagOverrides: { [FLAG]: true } };
      const put = await h.call('PUT', '/cp/sandbox/scenarios', next, bearer(dev.accessToken), ip());
      expect(put.status).toBe(200);
      expect((await h.call('GET', '/cp/sandbox/scenarios', undefined, bearer(dev.accessToken), ip())).body).toMatchObject(next);
      const other = await signIn('DEVELOPER');
      expect((await h.call('GET', '/cp/sandbox/scenarios', undefined, bearer(other.accessToken), ip())).body).toMatchObject({ emptyState: false });
      expect((await h.call('PUT', '/cp/sandbox/scenarios', { ...next, flagOverrides: { 'no.existe': true } }, bearer(dev.accessToken), ip())).status).toBe(422);
      expect((await h.call('PUT', '/cp/sandbox/scenarios', { ...next, latencyMs: 99_999 }, bearer(dev.accessToken), ip())).status).toBe(422);
      const design = await signIn('DESIGN_ADMIN');
      expect((await h.call('GET', '/cp/sandbox/health', undefined, bearer(design.accessToken), ip())).status).toBe(403);
    });
  });
});
