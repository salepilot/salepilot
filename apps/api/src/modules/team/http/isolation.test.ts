import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type Role, type TestTenant } from '../../../testing/harness.js';

describe('equipo: aislamiento, permisos por rol y plan (API completa)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let seq = 0;
  const newEmail = (): string => `aislada-${(seq += 1)}@ejemplo.co`;
  const team = () => h.newTenant({ users: true });
  const rows = async (t: TestTenant, path: string): Promise<Array<Record<string, unknown>>> => {
    const response = await h.api(t, 'owner', 'GET', path);
    return Array.isArray(response.body['items']) ? response.body['items'].map((item) => Object(item)) : [];
  };
  const memberId = async (t: TestTenant, role: Role): Promise<string> =>
    String((await rows(t, '/team/members')).find((member) => member['email'] === t.emails[role])?.['id']);
  const invite = (t: TestTenant, role: Role, email: string) => h.api(t, role, 'POST', '/team/invitations', { email, role: 'agent' });
  const invitationId = async (t: TestTenant, email: string): Promise<string> => {
    const created = await invite(t, 'owner', email);
    expect(created.status).toBe(201);
    return String(created.body['invitationId']);
  };

  describe('aislamiento entre negocios', () => {
    it('B no ve las invitaciones de A y tampoco las revoca ni las reenvía (404), y siguen vigentes', async () => {
      const a = await team();
      const b = await team();
      const email = newEmail();
      const id = await invitationId(a, email);
      expect((await rows(b, '/team/invitations')).map((row) => row['id'])).not.toContain(id);
      expect((await h.api(b, 'owner', 'DELETE', `/team/invitations/${id}`)).status).toBe(404);
      expect((await h.api(b, 'owner', 'POST', `/team/invitations/${id}/resend`)).status).toBe(404);
      const own = (await rows(a, '/team/invitations')).find((row) => row['id'] === id);
      expect(own).toMatchObject({ email, status: 'pending' });
    });

    it('B no quita ni cambia a un integrante de A (404) y el integrante conserva rol y estado', async () => {
      const a = await team();
      const b = await team();
      const agent = await memberId(a, 'agent');
      expect((await h.api(b, 'owner', 'DELETE', `/team/members/${agent}`)).status).toBe(404);
      expect((await h.api(b, 'owner', 'PATCH', `/team/members/${agent}`, { status: 'disabled' })).status).toBe(404);
      expect((await rows(a, '/team/members')).find((row) => row['id'] === agent)).toMatchObject({ role: 'agent', status: 'active' });
      expect(await rows(a, '/team/members')).toHaveLength(4);
    });

    it('el tenantId de una cabecera no da acceso al equipo ajeno: la lista sale del token', async () => {
      const a = await team();
      const b = await team();
      const response = await h.api(b, 'owner', 'GET', '/team/members', undefined, { 'x-tenant-id': a.tenantId });
      const emails = (Array.isArray(response.body['items']) ? response.body['items'] : []).map((item) => Object(item)['email']);
      expect(emails.sort()).toEqual(Object.values(b.emails).sort());
    });

    it('sin sesión no se lista ni se invita (401)', async () => {
      expect((await h.call('GET', '/team/members')).status).toBe(401);
      expect((await h.call('POST', '/team/invitations', { email: newEmail(), role: 'agent' })).status).toBe(401);
      expect((await h.call('DELETE', '/team/members/mem_cualquiera')).status).toBe(401);
    });
  });

  describe('permisos por rol', () => {
    it('agent y viewer no revocan, reenvían, cambian ni quitan; la invitación y la persona siguen intactas', async () => {
      const t = await team();
      const id = await invitationId(t, newEmail());
      const target = await memberId(t, 'viewer');
      for (const role of ['agent', 'viewer'] as const) {
        expect((await h.api(t, role, 'DELETE', `/team/invitations/${id}`)).status, role).toBe(403);
        expect((await h.api(t, role, 'POST', `/team/invitations/${id}/resend`)).status, role).toBe(403);
        expect((await h.api(t, role, 'PATCH', `/team/members/${target}`, { role: 'agent' })).status, role).toBe(403);
        expect((await h.api(t, role, 'DELETE', `/team/members/${target}`)).status, role).toBe(403);
        expect((await invite(t, role, newEmail())).status, role).toBe(403);
      }
      expect((await rows(t, '/team/invitations')).find((row) => row['id'] === id)?.['status']).toBe('pending');
      expect((await rows(t, '/team/members')).find((row) => row['id'] === target)).toMatchObject({ role: 'viewer', status: 'active' });
    });

    it('admin invita y revoca; no quita a un propietario', async () => {
      const t = await team();
      const created = await invite(t, 'admin', newEmail());
      expect(created.status).toBe(201);
      expect((await h.api(t, 'admin', 'DELETE', `/team/invitations/${String(created.body['invitationId'])}`)).status).toBe(204);
      expect((await h.api(t, 'admin', 'DELETE', `/team/members/${await memberId(t, 'owner')}`)).status).toBe(403);
    });
  });

  describe('plan vigente', () => {
    // Decisión registrada en docs/backend/decisiones.md (B-sesión de equipo, «Hoy no se aplica a /team/*»): con la prueba vencida o la
    // suscripción cancelada el propietario puede gestionar su equipo, para resolver la facturación. Esta prueba fija esa decisión:
    // si cambia, se cambia aquí y en el registro.
    it('con la suscripción cancelada, invitar, cambiar y quitar siguen permitidos (equipo exento de la guarda de plan)', async () => {
      const t = await team();
      const agent = await memberId(t, 'agent');
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { status: 'canceled' } });
      expect((await invite(t, 'owner', newEmail())).status).toBe(201);
      expect((await h.api(t, 'owner', 'PATCH', `/team/members/${agent}`, { role: 'viewer' })).status).toBe(200);
      expect((await h.api(t, 'owner', 'DELETE', `/team/members/${agent}`)).status).toBe(200);
      expect((await h.api(t, 'owner', 'GET', '/team/members')).status).toBe(200);
    });
  });

  describe('idempotencia', () => {
    it('revocar dos veces a la vez: una da 204 y la otra 409; quitar dos veces: 200 y luego 404', async () => {
      const t = await team();
      const id = await invitationId(t, newEmail());
      const results = await Promise.all([h.api(t, 'owner', 'DELETE', `/team/invitations/${id}`), h.api(t, 'owner', 'DELETE', `/team/invitations/${id}`)]);
      expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
      const agent = await memberId(t, 'agent');
      expect((await h.api(t, 'owner', 'DELETE', `/team/members/${agent}`)).status).toBe(200);
      expect((await h.api(t, 'owner', 'DELETE', `/team/members/${agent}`)).status).toBe(404);
    });
  });
});
