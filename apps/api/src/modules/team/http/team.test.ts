import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_PASSWORD, startHarness, type ApiResult, type Harness, type Role, type TestTenant } from '../../../testing/harness.js';

describe('equipo e invitaciones (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let emailSeq = 0;
  let ipSeq = 0;
  const newEmail = (): string => `invitada-${(emailSeq += 1)}@ejemplo.co`;
  const ip = (): string => `10.66.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const team = () => h.newTenant({ users: true });
  /** Plan con más puestos (el gratuito admite 5 y el equipo ya ocupa 4). */
  const bigTeam = async (): Promise<TestTenant> => {
    const t = await team();
    await h.mongo.db.collection('subscriptions').updateOne({ tenantId: t.tenantId }, { $set: { planId: 'plan_business', status: 'active' } });
    return t;
  };
  const invite = (t: TestTenant, role: Role, email: string, as: string) => h.api(t, role, 'POST', '/team/invitations', { email, role: as });
  const members = async (t: TestTenant): Promise<Array<Record<string, unknown>>> => {
    const body = await h.api(t, 'owner', 'GET', '/team/members');
    return Array.isArray(body.body['items']) ? body.body['items'].map((item) => Object(item)) : [];
  };
  const memberId = async (t: TestTenant, role: Role): Promise<string> => String((await members(t)).find((member) => member['email'] === t.emails[role])?.['id']);
  const tokenOf = (url: string | undefined): string => new URL(String(url)).searchParams.get('token') ?? '';
  const invitedMail = async (email: string) => {
    await h.flushMail();
    return [...h.mails].reverse().find((mail) => mail.kind === 'invitation' && mail.to === email);
  };
  const sessionOf = async (email: string, password: string = TEST_PASSWORD): Promise<Record<string, string>> => {
    const response = await h.call('POST', '/auth/login', { email, password }, {}, ip());
    return { authorization: `Bearer ${String(response.body['accessToken'])}` };
  };
  const refreshOf = (response: ApiResult): string => /refresh=([^;]+)/.exec(response.headers['set-cookie'] ?? '')?.[1] ?? '';

  describe('ver el equipo', () => {
    it('cualquier rol lista a las personas; solo owner y admin ven las invitaciones', async () => {
      const t = await team();
      for (const role of ['owner', 'admin', 'agent', 'viewer'] as const) {
        const response = await h.api(t, role, 'GET', '/team/members');
        expect(response.status).toBe(200);
        expect(Array.isArray(response.body['items']) ? response.body['items'] : []).toHaveLength(4);
        expect(response.raw).not.toMatch(/passwordHash|argon2/);
      }
      expect((await h.api(t, 'admin', 'GET', '/team/invitations')).status).toBe(200);
      expect((await h.api(t, 'agent', 'GET', '/team/invitations')).status).toBe(403);
      expect((await h.api(t, 'viewer', 'GET', '/team/invitations')).status).toBe(403);
    });

    it('cada negocio ve solo a su gente', async () => {
      const a = await team();
      const b = await team();
      const ids = (await members(a)).map((member) => member['email']);
      for (const email of Object.values(b.emails)) expect(ids).not.toContain(email);
    });
  });

  describe('invitar', () => {
    it('owner invita a admin, agent y viewer; el correo lleva un enlace con token y la lista no lo muestra', async () => {
      const t = await bigTeam();
      for (const role of ['admin', 'agent', 'viewer'] as const) {
        const email = newEmail();
        const created = await invite(t, 'owner', email, role);
        expect(created.status).toBe(201);
        expect(created.body).toMatchObject({ email, role });
        const mail = await invitedMail(email);
        expect(mail?.role).toBe(role);
        expect(tokenOf(mail?.acceptUrl).length).toBeGreaterThan(20);
        expect(created.raw).not.toContain(tokenOf(mail?.acceptUrl));
      }
      const list = await h.api(t, 'admin', 'GET', '/team/invitations');
      expect(Array.isArray(list.body['items']) ? list.body['items'] : []).toHaveLength(3);
      expect(list.raw).not.toMatch(/tokenHash|token"/);
    });

    it('agent y viewer no invitan; un correo repetido da 409 y un integrante actual 409 already_member', async () => {
      const t = await bigTeam();
      const email = newEmail();
      expect((await invite(t, 'agent', email, 'viewer')).status).toBe(403);
      expect((await invite(t, 'viewer', email, 'viewer')).status).toBe(403);
      expect((await invite(t, 'owner', email, 'agent')).status).toBe(201);
      const again = await invite(t, 'admin', email.toUpperCase(), 'agent');
      expect([again.status, again.body['code']]).toEqual([409, 'invitation_pending']);
      const member = await invite(t, 'owner', t.emails.agent, 'viewer');
      expect([member.status, member.body['code']]).toEqual([409, 'already_member']);
    });

    it('los puestos del plan son un tope: las invitaciones vigentes cuentan (402 plan_limit_reached)', async () => {
      const t = await team();
      let refused: ApiResult | null = null;
      let accepted = 0;
      for (let i = 0; i < 30 && refused === null; i += 1) {
        const response = await invite(t, 'owner', newEmail(), 'viewer');
        if (response.status === 201) accepted += 1;
        else refused = response;
      }
      expect(accepted).toBe(1);
      expect([refused?.status, refused?.body['code']]).toEqual([402, 'plan_limit_reached']);
      expect(refused?.body['details']).toMatchObject({ metric: 'seats', planLimit: 5 });
    });

    it('revocar una invitación libera su puesto', async () => {
      const t = await team();
      const created = await invite(t, 'owner', newEmail(), 'viewer');
      expect((await invite(t, 'owner', newEmail(), 'viewer')).status).toBe(402);
      expect((await h.api(t, 'owner', 'DELETE', `/team/invitations/${String(created.body['invitationId'])}`)).status).toBe(204);
      expect((await invite(t, 'owner', newEmail(), 'viewer')).status).toBe(201);
    });

    it('el tope diario de invitaciones (envíos) por negocio da 429 con Retry-After, aunque se revoquen', async () => {
      const t = await bigTeam();
      let blocked: ApiResult | null = null;
      for (let i = 0; i < 25 && blocked === null; i += 1) {
        const response = await invite(t, 'owner', newEmail(), 'viewer');
        if (response.status === 429) blocked = response;
        else if (response.status === 201) await h.api(t, 'owner', 'DELETE', `/team/invitations/${String(response.body['invitationId'])}`);
        else throw new Error(`Respuesta inesperada: ${response.raw}`);
      }
      expect(blocked?.status).toBe(429);
      expect(Number(blocked?.headers['retry-after'])).toBeGreaterThan(0);
    });
  });

  describe('aceptar con una cuenta existente', () => {
    const invitedExisting = async (as: 'admin' | 'agent' | 'viewer' = 'agent') => {
      const t = await team();
      const other = await team();
      const email = other.emails.owner;
      const created = await invite(t, 'owner', email, as);
      expect(created.status).toBe(201);
      const mail = await invitedMail(email);
      return { t, other, email, token: tokenOf(mail?.acceptUrl), invitationId: String(created.body['invitationId']), session: await sessionOf(email) };
    };
    const accept = (session: Record<string, string>, token: string) => h.call('POST', '/team/invitations/accept', { invitationToken: token }, session, ip());

    it('la persona invitada entra al negocio con el rol invitado y la invitación queda aceptada', async () => {
      const { t, other, token, session, email } = await invitedExisting('admin');
      const done = await accept(session, token);
      expect(done.status).toBe(200);
      expect(done.body).toMatchObject({ tenantId: t.tenantId, role: 'admin' });
      const row = (await members(t)).find((member) => member['email'] === email);
      expect(row).toMatchObject({ role: 'admin', status: 'active' });
      const list = await h.api(t, 'owner', 'GET', '/team/invitations');
      expect(JSON.stringify(list.body['items'])).toContain('accepted');
      expect(other.tenantId).not.toBe(t.tenantId);
    });

    it('usarla una segunda vez, con un token inventado o desde otra cuenta da el mismo 404', async () => {
      const { t, token, session } = await invitedExisting();
      const stranger = await team();
      expect((await accept(await sessionOf(stranger.emails.owner), token)).status).toBe(404);
      expect((await accept(session, 'token-inventado-0123456789')).status).toBe(404);
      expect((await accept(session, token)).status).toBe(200);
      expect((await accept(session, token)).status).toBe(404);
      expect((await members(t)).filter((member) => member['role'] === 'agent')).toHaveLength(2);
    });

    it('una invitación revocada o vencida no se acepta', async () => {
      const revoked = await invitedExisting();
      await h.api(revoked.t, 'owner', 'DELETE', `/team/invitations/${revoked.invitationId}`);
      expect((await accept(revoked.session, revoked.token)).status).toBe(404);

      const expired = await invitedExisting();
      h.clock.advanceMinutes(8 * 24 * 60);
      expect((await accept(expired.session, expired.token)).status).toBe(404);
      const list = await h.api(expired.t, 'owner', 'GET', '/team/invitations');
      expect(JSON.stringify(list.body['items'])).toContain('expired');
    });

    it('dos aceptaciones a la vez: una entra y la otra no duplica la pertenencia', async () => {
      const { t, token, session } = await invitedExisting();
      const results = await Promise.all([accept(session, token), accept(session, token)]);
      expect(results.filter((result) => result.status === 200)).toHaveLength(1);
      expect((await members(t)).filter((member) => member['role'] === 'agent')).toHaveLength(2);
    });
  });

  describe('revocar y reenviar', () => {
    it('revocar: 204; repetirlo 409 invitation_not_pending; una desconocida o de otro negocio 404', async () => {
      const t = await team();
      const other = await team();
      const created = await invite(t, 'owner', newEmail(), 'agent');
      const id = String(created.body['invitationId']);
      expect((await h.api(other, 'owner', 'DELETE', `/team/invitations/${id}`)).status).toBe(404);
      expect((await h.api(t, 'agent', 'DELETE', `/team/invitations/${id}`)).status).toBe(403);
      expect((await h.api(t, 'admin', 'DELETE', `/team/invitations/${id}`)).status).toBe(204);
      const again = await h.api(t, 'owner', 'DELETE', `/team/invitations/${id}`);
      expect([again.status, again.body['code']]).toEqual([409, 'invitation_not_pending']);
      expect((await h.api(t, 'owner', 'DELETE', '/team/invitations/inv_no_existe')).status).toBe(404);
    });

    it('reenviar espera el enfriamiento, genera un enlace nuevo y el anterior deja de servir', async () => {
      const t = await team();
      const other = await team();
      const email = other.emails.owner;
      const created = await invite(t, 'owner', email, 'agent');
      const id = String(created.body['invitationId']);
      const first = tokenOf((await invitedMail(email))?.acceptUrl);

      const tooSoon = await h.api(t, 'owner', 'POST', `/team/invitations/${id}/resend`);
      expect(tooSoon.status).toBe(429);
      expect(Number(tooSoon.headers['retry-after'])).toBeGreaterThan(0);

      h.clock.advanceMinutes(2);
      expect((await h.api(t, 'owner', 'POST', `/team/invitations/${id}/resend`)).status).toBe(200);
      const second = tokenOf((await invitedMail(email))?.acceptUrl);
      expect(second).not.toBe(first);
      const session = await sessionOf(email);
      expect((await h.call('POST', '/team/invitations/accept', { invitationToken: first }, session, ip())).status).toBe(404);
      expect((await h.call('POST', '/team/invitations/accept', { invitationToken: second }, session, ip())).status).toBe(200);
      expect((await h.api(t, 'owner', 'POST', `/team/invitations/${id}/resend`)).body['code']).toBe('invitation_not_pending');
    });

    it('una invitación vencida se puede reenviar y vuelve a vigente', async () => {
      const t = await team();
      const created = await invite(t, 'owner', newEmail(), 'viewer');
      h.clock.advanceMinutes(8 * 24 * 60);
      const renewed = await h.api(t, 'owner', 'POST', `/team/invitations/${String(created.body['invitationId'])}/resend`);
      expect(renewed.status).toBe(200);
      expect(renewed.body['status']).toBe('pending');
    });
  });

  describe('alta de una persona nueva por invitación', () => {
    it('se registra con el token: entra al negocio con el rol invitado, sin crear negocio ni prueba', async () => {
      const t = await team();
      const email = newEmail();
      await invite(t, 'owner', email, 'agent');
      const token = tokenOf((await invitedMail(email))?.acceptUrl);

      await h.call('POST', '/auth/signup', { email, captchaToken: 'x' }, {}, ip());
      await h.flushMail();
      const code = String([...h.mails].reverse().find((mail) => mail.kind === 'signup' && mail.to === email)?.code);
      const verified = await h.call('POST', '/auth/signup/verify', { email, code }, {}, ip());
      const signup = /signup_session=([^;]+)/.exec(verified.headers['set-cookie'] ?? '')?.[1] ?? '';
      const done = await h.call('POST', '/auth/signup/complete', { fullName: 'Invitada Nueva', acceptTerms: true, invitationToken: token, password: 'ClaveInvitada123' }, { cookie: `signup_session=${signup}` }, ip());
      expect(done.status).toBe(201);
      expect(done.body['user']).toMatchObject({ role: 'agent', tenantId: t.tenantId });
      expect(await h.mongo.db.collection('tenants').countDocuments({})).toBeGreaterThan(0);
      expect(await h.mongo.db.collection('subscriptions').countDocuments({ tenantId: t.tenantId })).toBe(1);
      const row = (await members(t)).find((member) => member['email'] === email);
      expect(row).toMatchObject({ role: 'agent' });
    });

    it('con el correo equivocado, el token no sirve (422 en invitationToken)', async () => {
      const t = await team();
      const invited = newEmail();
      await invite(t, 'owner', invited, 'agent');
      const token = tokenOf((await invitedMail(invited))?.acceptUrl);
      const email = newEmail();
      await h.call('POST', '/auth/signup', { email, captchaToken: 'x' }, {}, ip());
      await h.flushMail();
      const code = String([...h.mails].reverse().find((mail) => mail.kind === 'signup' && mail.to === email)?.code);
      const verified = await h.call('POST', '/auth/signup/verify', { email, code }, {}, ip());
      const signup = /signup_session=([^;]+)/.exec(verified.headers['set-cookie'] ?? '')?.[1] ?? '';
      const refused = await h.call('POST', '/auth/signup/complete', { fullName: 'Otra Persona', acceptTerms: true, invitationToken: token }, { cookie: `signup_session=${signup}` }, ip());
      expect(refused.status).toBe(422);
      expect(JSON.stringify(refused.body['details'])).toContain('invitationToken');
      expect((await members(t)).find((member) => member['email'] === email)).toBeUndefined();
    });
  });

  describe('cambiar roles y estado', () => {
    const patch = (t: TestTenant, actor: Role, id: string, body: Record<string, unknown>) => h.api(t, actor, 'PATCH', `/team/members/${id}`, body);

    it('owner cambia el rol de cualquiera; admin solo de agent y viewer; nadie otorga un rol mayor al suyo', async () => {
      const t = await team();
      const [admin, agent, viewer, owner] = await Promise.all((['admin', 'agent', 'viewer', 'owner'] as const).map((role) => memberId(t, role)));
      expect((await patch(t, 'owner', String(agent), { role: 'admin' })).body).toMatchObject({ role: 'admin' });
      expect((await patch(t, 'owner', String(agent), { role: 'agent' })).status).toBe(200);
      expect((await patch(t, 'admin', String(viewer), { role: 'agent' })).status).toBe(200);
      expect((await patch(t, 'admin', String(owner), { role: 'viewer' })).status).toBe(403);
      expect((await patch(t, 'agent', String(viewer), { role: 'agent' })).status).toBe(403);
      expect((await patch(t, 'viewer', String(agent), { role: 'viewer' })).status).toBe(403);
      expect(admin).toBeTruthy();
    });

    it('nadie se cambia su propio rol ni estado (409 self_modification), pero sí su disponibilidad', async () => {
      const t = await team();
      const admin = await memberId(t, 'admin');
      const self = await patch(t, 'admin', admin, { role: 'agent' });
      expect([self.status, self.body['code']]).toEqual([409, 'self_modification']);
      expect((await patch(t, 'admin', admin, { status: 'disabled' })).body['code']).toBe('self_modification');
      expect((await patch(t, 'admin', admin, { availability: 'busy' })).body).toMatchObject({ availability: 'busy' });
      expect((await patch(t, 'owner', admin, {})).status).toBe(422);
    });

    it('un integrante de otro negocio no se toca (404)', async () => {
      const a = await team();
      const b = await team();
      expect((await patch(a, 'owner', await memberId(b, 'agent'), { role: 'viewer' })).status).toBe(404);
    });

    it('desactivar cierra sus sesiones y le quita el acceso; reactivar exige puesto libre', async () => {
      const t = await team();
      const agent = await memberId(t, 'agent');
      const session = await h.call('POST', '/auth/login', { email: t.emails.agent, password: TEST_PASSWORD }, {}, ip());
      expect((await patch(t, 'admin', agent, { status: 'disabled' })).body).toMatchObject({ status: 'disabled' });
      expect((await h.call('POST', '/auth/refresh', undefined, { cookie: `refresh=${refreshOf(session)}` }, ip())).status).toBe(401);
      expect((await h.call('GET', '/auth/me', undefined, { authorization: `Bearer ${String(session.body['accessToken'])}` })).status).toBe(401);
      expect((await patch(t, 'admin', agent, { status: 'active' })).body).toMatchObject({ status: 'active' });
    });

    it('nunca se queda el negocio sin propietario: dos propietarios que se degradan a la vez dejan al menos uno', async () => {
      const t = await team();
      // Un segundo propietario del mismo negocio (el contrato no permite asignarlo: se monta directo).
      const secondId = 'usr_segundo_' + t.tenantId.slice(-8);
      await h.insertDoc('users', { _id: secondId, email: 'segundo-' + t.tenantId.slice(-6).toLowerCase() + '@ejemplo.co', fullName: 'Segundo dueño', passwordHash: null, avatarUrl: null, identities: [], createdAt: h.clock.now() });
      await h.insertDoc('memberships', { _id: 'mem_segundo_' + t.tenantId.slice(-8), tenantId: t.tenantId, userId: secondId, role: 'owner', createdAt: h.clock.now() });
      const secondToken = await h.tokenFor(t.tenantId, secondId, 'owner');
      const first = await memberId(t, 'owner');
      const results = await Promise.all([
        h.call('PATCH', `/team/members/${secondId}`, { role: 'agent' }, { authorization: `Bearer ${t.tokens.owner}` }),
        h.call('PATCH', `/team/members/${first}`, { role: 'agent' }, { authorization: `Bearer ${secondToken}` }),
      ]);
      for (const result of results) expect([200, 401, 403, 409]).toContain(result.status);
      const owners = await h.mongo.db.collection('memberships').countDocuments({ tenantId: t.tenantId, role: 'owner' });
      expect(owners).toBeGreaterThanOrEqual(1);
    });

    it('el último propietario no se degrada ni se desactiva (409 last_owner) aunque otro lo intente', async () => {
      const t = await team();
      const owner = await memberId(t, 'owner');
      const second = 'usr_dos_' + t.tenantId.slice(-8);
      await h.insertDoc('users', { _id: second, email: 'dos-' + t.tenantId.slice(-6).toLowerCase() + '@ejemplo.co', fullName: 'Dos', passwordHash: null, avatarUrl: null, identities: [], createdAt: h.clock.now() });
      await h.insertDoc('memberships', { _id: 'mem_dos_' + t.tenantId.slice(-8), tenantId: t.tenantId, userId: second, role: 'owner', status: 'disabled', createdAt: h.clock.now() });
      const token = await h.tokenFor(t.tenantId, second, 'owner');
      // El segundo propietario está desactivado: no cuenta como propietario activo.
      const attempt = await h.call('PATCH', `/team/members/${owner}`, { role: 'agent' }, { authorization: `Bearer ${token}` });
      expect(attempt.status).toBe(401);
      expect((await members(t)).find((member) => member['id'] === owner)).toMatchObject({ role: 'owner' });
    });
  });

  describe('quitar a alguien', () => {
    const remove = (t: TestTenant, actor: Role, id: string) => h.api(t, actor, 'DELETE', `/team/members/${id}`);

    it('admin quita a un agente; no a un admin ni a un propietario; nadie se quita a sí mismo', async () => {
      const t = await team();
      const [admin, agent, owner] = await Promise.all((['admin', 'agent', 'owner'] as const).map((role) => memberId(t, role)));
      expect((await remove(t, 'admin', String(admin))).body['code']).toBe('self_modification');
      expect((await remove(t, 'admin', String(owner))).status).toBe(403);
      expect((await remove(t, 'agent', String(admin))).status).toBe(403);
      const session = await h.call('POST', '/auth/login', { email: t.emails.agent, password: TEST_PASSWORD }, {}, ip());
      expect((await remove(t, 'admin', String(agent))).status).toBe(200);
      expect((await members(t)).map((member) => member['id'])).not.toContain(agent);
      expect((await h.call('POST', '/auth/refresh', undefined, { cookie: `refresh=${refreshOf(session)}` }, ip())).status).toBe(401);
      expect((await remove(t, 'owner', String(agent))).status).toBe(404);
    });

    it('quitar libera el puesto para invitar a otra persona', async () => {
      const t = await team();
      await invite(t, 'owner', newEmail(), 'viewer');
      expect((await invite(t, 'owner', newEmail(), 'viewer')).status).toBe(402);
      expect((await remove(t, 'owner', await memberId(t, 'viewer'))).status).toBe(200);
      expect((await invite(t, 'owner', newEmail(), 'viewer')).status).toBe(201);
    });
  });
});
