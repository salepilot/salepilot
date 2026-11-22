import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_PASSWORD, startHarness, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';

describe('acceso y cuenta (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let ipSeq = 0;
  const ip = (): string => `10.55.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const people = () => h.newTenant({ users: true });
  const post = (path: string, body?: unknown, headers: Record<string, string> = {}) => h.call('POST', path, body, headers, ip());
  const login = (email: string, password: string = TEST_PASSWORD) => post('/auth/login', { email, password });
  const cookieValue = (response: ApiResult, name: string): string => new RegExp(`${name}=([^;]+)`).exec(response.headers['set-cookie'] ?? '')?.[1] ?? '';
  const refreshOf = (response: ApiResult): string => cookieValue(response, 'refresh');
  const withRefresh = (token: string): Record<string, string> => ({ cookie: `refresh=${token}` });
  const bearer = (response: ApiResult): Record<string, string> => ({ authorization: `Bearer ${String(response.body['accessToken'])}` });
  const captcha = { captchaToken: 'captcha-de-prueba' };
  const lastMail = (kind: string, to: string) => [...h.mails].reverse().find((mail) => mail.kind === kind && mail.to === to);

  describe('contraseña', () => {
    it('entra con correo y contraseña: token de acceso, perfil y refresh en cookie httpOnly limitada a /auth', async () => {
      const t = await people();
      const response = await login(t.emails.owner.toUpperCase());
      expect(response.status).toBe(200);
      expect(typeof response.body['accessToken']).toBe('string');
      expect(response.body['user']).toMatchObject({ email: t.emails.owner, role: 'owner', tenantId: t.tenantId });
      const cookie = response.headers['set-cookie'] ?? '';
      expect(cookie).toMatch(/refresh=/);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
      expect(response.raw).not.toContain('passwordHash');
      expect(response.raw).not.toContain(refreshOf(response));
    });

    it('correo inexistente y contraseña incorrecta dan exactamente el mismo 401', async () => {
      const t = await people();
      const wrong = await login(t.emails.owner, 'OtraClave999');
      const unknown = await login('nadie@ejemplo.co', 'OtraClave999');
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect({ ...wrong.body, requestId: '' }).toEqual({ ...unknown.body, requestId: '' });
    });

    it('5 fallos en 15 minutos bloquean (429 AUTH_RATE_LIMITED con Retry-After), incluso con la clave buena, y se libera con el tiempo', async () => {
      const t = await people();
      for (let i = 0; i < 5; i += 1) expect((await login(t.emails.owner, 'Incorrecta123')).status).toBe(401);
      const blocked = await login(t.emails.owner, 'Incorrecta123');
      expect([blocked.status, blocked.body['code']]).toEqual([429, 'AUTH_RATE_LIMITED']);
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
      expect((await login(t.emails.owner)).status).toBe(429);
      h.clock.advanceMinutes(16);
      expect((await login(t.emails.owner)).status).toBe(200);
    });

    it('el bloqueo cuenta igual para un correo sin cuenta (no revela si existe) y un acierto lo reinicia', async () => {
      for (let i = 0; i < 5; i += 1) await login('fantasma@ejemplo.co', 'Incorrecta123');
      expect((await login('fantasma@ejemplo.co', 'Incorrecta123')).status).toBe(429);

      const t = await people();
      for (let i = 0; i < 4; i += 1) await login(t.emails.owner, 'Incorrecta123');
      expect((await login(t.emails.owner)).status).toBe(200);
      for (let i = 0; i < 4; i += 1) expect((await login(t.emails.owner, 'Incorrecta123')).status).toBe(401);
    });

    it('una persona sin negocio no puede entrar (el mismo 401)', async () => {
      const t = await people();
      await h.mongo.db.collection('memberships').deleteMany({ tenantId: t.tenantId });
      expect((await login(t.emails.owner)).status).toBe(401);
    });
  });

  describe('sesión: perfil, refresh y cierre', () => {
    it('/auth/me devuelve el perfil con sus negocios; sin token o con uno falso, 401', async () => {
      const t = await people();
      const session = await login(t.emails.admin);
      const me = await h.call('GET', '/auth/me', undefined, bearer(session));
      expect(me.status).toBe(200);
      expect(me.body).toMatchObject({ email: t.emails.admin, role: 'admin', activeTenantId: t.tenantId, methods: { password: true, google: false } });
      expect((await h.call('GET', '/auth/me')).status).toBe(401);
      expect((await h.call('GET', '/auth/me', undefined, { authorization: 'Bearer token.falso.xxx' })).status).toBe(401);
    });

    it('un cambio de rol o una baja rigen de inmediato, sin esperar a que venza el token', async () => {
      const t = await people();
      const session = await login(t.emails.owner);
      expect((await h.call('GET', '/team/invitations', undefined, bearer(session))).status).toBe(200);
      await h.mongo.db.collection('memberships').updateOne({ tenantId: t.tenantId, userId: t.userIds.owner }, { $set: { role: 'viewer' } });
      expect((await h.call('GET', '/team/invitations', undefined, bearer(session))).status).toBe(403);
      await h.mongo.db.collection('memberships').updateOne({ tenantId: t.tenantId, userId: t.userIds.owner }, { $set: { status: 'disabled' } });
      expect((await h.call('GET', '/auth/me', undefined, bearer(session))).status).toBe(401);
    });

    it('el refresh rota: da un token nuevo y reusar el anterior revoca toda la familia', async () => {
      const t = await people();
      const session = await login(t.emails.owner);
      const first = refreshOf(session);
      const rotated = await post('/auth/refresh', undefined, withRefresh(first));
      expect(rotated.status).toBe(200);
      const second = refreshOf(rotated);
      expect(second).not.toBe(first);
      expect(typeof rotated.body['accessToken']).toBe('string');

      expect((await post('/auth/refresh', undefined, withRefresh(first))).status).toBe(401);
      // La copia robada dejó muerta también a la sesión legítima.
      expect((await post('/auth/refresh', undefined, withRefresh(second))).status).toBe(401);
    });

    it('sin cookie o con una inventada, 401', async () => {
      expect((await post('/auth/refresh')).status).toBe(401);
      expect((await post('/auth/refresh', undefined, withRefresh('inventada'))).status).toBe(401);
    });

    it('un refresh vencido no sirve', async () => {
      const t = await people();
      const session = await login(t.emails.owner);
      h.clock.advanceMinutes(31 * 24 * 60);
      expect((await post('/auth/refresh', undefined, withRefresh(refreshOf(session)))).status).toBe(401);
    });

    it('cerrar sesión revoca el refresh y borra la cookie; repetirlo es inocuo', async () => {
      const t = await people();
      const session = await login(t.emails.owner);
      const token = refreshOf(session);
      const out = await post('/auth/logout', undefined, { ...bearer(session), ...withRefresh(token) });
      expect(out.status).toBe(200);
      expect((await post('/auth/refresh', undefined, withRefresh(token))).status).toBe(401);
      expect((await post('/auth/logout', undefined, { ...bearer(session), ...withRefresh(token) })).status).toBe(200);
      expect((await post('/auth/logout')).status).toBe(401);
    });

    it('cambiar de negocio: solo a uno propio (403 si no), con sesión nueva y la anterior revocada', async () => {
      const a = await people();
      const b = await people();
      const session = await login(a.emails.owner);
      await h.insertDoc('memberships', { _id: 'mem_extra_' + b.tenantId, tenantId: b.tenantId, userId: a.userIds.owner, role: 'agent', createdAt: h.clock.now() });

      const other = await people();
      const denied = await post('/auth/switch-tenant', { tenantId: other.tenantId }, { ...bearer(session), ...withRefresh(refreshOf(session)) });
      expect(denied.status).toBe(403);

      const switched = await post('/auth/switch-tenant', { tenantId: b.tenantId }, { ...bearer(session), ...withRefresh(refreshOf(session)) });
      expect(switched.status).toBe(200);
      expect(switched.body['activeTenantId']).toBe(b.tenantId);
      expect((await h.call('GET', '/auth/me', undefined, bearer(switched))).body).toMatchObject({ role: 'agent', activeTenantId: b.tenantId });
      expect((await post('/auth/refresh', undefined, withRefresh(refreshOf(session)))).status).toBe(401);
      expect((await post('/auth/refresh', undefined, withRefresh(refreshOf(switched)))).status).toBe(200);
    });
  });

  describe('cambiar la contraseña', () => {
    const setPassword = (session: ApiResult, body: unknown) => h.call('PUT', '/auth/password', body, { ...bearer(session), ...withRefresh(refreshOf(session)) });

    it('exige la actual y una nueva que cumpla la política', async () => {
      const t = await people();
      const session = await login(t.emails.owner);
      expect((await setPassword(session, { currentPassword: 'Incorrecta123', newPassword: 'NuevaClave456' })).status).toBe(401);
      for (const weak of ['corta1', 'sololetrasaquiii', '123456789012', 'x'.repeat(129) + '1']) {
        const refused = await setPassword(session, { currentPassword: TEST_PASSWORD, newPassword: weak });
        expect(refused.status).toBe(422);
        expect(JSON.stringify(refused.body['details'])).toContain('newPassword');
      }
    });

    it('al cambiarla se cierran las demás sesiones pero la actual sigue; la clave vieja ya no entra', async () => {
      const t = await people();
      const here = await login(t.emails.owner);
      const elsewhere = await login(t.emails.owner);
      expect((await setPassword(here, { currentPassword: TEST_PASSWORD, newPassword: 'NuevaClave456' })).status).toBe(204);
      expect((await post('/auth/refresh', undefined, withRefresh(refreshOf(elsewhere)))).status).toBe(401);
      expect((await post('/auth/refresh', undefined, withRefresh(refreshOf(here)))).status).toBe(200);
      expect((await login(t.emails.owner)).status).toBe(401);
      expect((await login(t.emails.owner, 'NuevaClave456')).status).toBe(200);
    });
  });

  describe('códigos por correo', () => {
    it('solicitar un código responde 202 igual con y sin cuenta, y solo envía correo si hay cuenta', async () => {
      const t = await people();
      const real = await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha });
      const ghost = await post('/auth/otp/request', { email: 'nadie-aqui@ejemplo.co', purpose: 'login', ...captcha });
      await h.flushMail();
      expect([real.status, ghost.status]).toEqual([202, 202]);
      expect(real.body['message']).toBe(ghost.body['message']);
      expect(lastMail('login', t.emails.owner)?.code).toMatch(/^\d{6}$/);
      expect(lastMail('login', 'nadie-aqui@ejemplo.co')).toBeUndefined();
    });

    it('con el código entra; el código es de un solo uso', async () => {
      const t = await people();
      await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha });
      await h.flushMail();
      const code = String(lastMail('login', t.emails.owner)?.code);
      const verified = await post('/auth/otp/verify', { email: t.emails.owner, purpose: 'login', code });
      expect(verified.status).toBe(200);
      expect(verified.body['user']).toMatchObject({ role: 'owner' });
      expect(refreshOf(verified)).not.toBe('');
      const reused = await post('/auth/otp/verify', { email: t.emails.owner, purpose: 'login', code });
      expect([reused.status, reused.body['code']]).toEqual([400, 'AUTH_CODE_INVALID']);
    });

    it('un código incorrecto, vencido o de otro correo dan el mismo error; a los 5 intentos el código se quema', async () => {
      const t = await people();
      await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha });
      await h.flushMail();
      const code = String(lastMail('login', t.emails.owner)?.code);
      const wrong = code === '000000' ? '111111' : '000000';
      for (let i = 0; i < 5; i += 1) expect((await post('/auth/otp/verify', { email: t.emails.owner, purpose: 'login', code: wrong })).body['code']).toBe('AUTH_CODE_INVALID');
      expect((await post('/auth/otp/verify', { email: t.emails.owner, purpose: 'login', code })).body['code']).toBe('AUTH_CODE_INVALID');

      h.clock.advanceMinutes(1);
      await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha });
      await h.flushMail();
      const fresh = String(lastMail('login', t.emails.owner)?.code);
      h.clock.advanceMinutes(11);
      expect((await post('/auth/otp/verify', { email: t.emails.owner, purpose: 'login', code: fresh })).body['code']).toBe('AUTH_CODE_INVALID');
    });

    it('pedir otro código invalida el anterior', async () => {
      const t = await people();
      await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha });
      await h.flushMail();
      const first = String(lastMail('login', t.emails.owner)?.code);
      h.clock.advanceMinutes(1);
      await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha });
      await h.flushMail();
      const second = String(lastMail('login', t.emails.owner)?.code);
      if (first !== second) expect((await post('/auth/otp/verify', { email: t.emails.owner, purpose: 'login', code: first })).status).toBe(400);
      expect((await post('/auth/otp/verify', { email: t.emails.owner, purpose: 'login', code: second })).status).toBe(200);
    });

    it('espera de 30 s entre solicitudes y 5 por hora por correo, con Retry-After', async () => {
      const t = await people();
      expect((await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha })).status).toBe(202);
      const tooSoon = await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha });
      expect([tooSoon.status, tooSoon.body['code']]).toEqual([429, 'AUTH_RATE_LIMITED']);
      expect(Number(tooSoon.headers['retry-after'])).toBeGreaterThan(0);
      for (let i = 0; i < 4; i += 1) {
        h.clock.advanceMinutes(1);
        expect((await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha })).status).toBe(202);
      }
      h.clock.advanceMinutes(1);
      expect((await post('/auth/otp/request', { email: t.emails.owner, purpose: 'login', ...captcha })).status).toBe(429);
    });

    it('la cuota también cuenta para correos sin cuenta (no se puede sondear qué correos existen)', async () => {
      const email = 'sondeo@ejemplo.co';
      expect((await post('/auth/otp/request', { email, purpose: 'login', ...captcha })).status).toBe(202);
      expect((await post('/auth/otp/request', { email, purpose: 'login', ...captcha })).status).toBe(429);
    });
  });

  describe('alta de cuenta y negocio', () => {
    const signup = async (email: string) => {
      await post('/auth/signup', { email, ...captcha });
      await h.flushMail();
      const code = String(lastMail('signup', email)?.code);
      return post('/auth/signup/verify', { email, code });
    };
    const complete = (verified: ApiResult, body: Record<string, unknown>) =>
      post('/auth/signup/complete', body, { cookie: `signup_session=${cookieValue(verified, 'signup_session')}` });

    it('el flujo completo crea persona, negocio con prueba gratuita y propietario, y abre sesión', async () => {
      const email = 'nuevo-dueno@ejemplo.co';
      const verified = await signup(email);
      expect(verified.status).toBe(204);
      expect(verified.headers['set-cookie']).toMatch(/HttpOnly/i);

      const done = await complete(verified, { acceptTerms: true, fullName: 'Dueña Nueva', businessName: 'Tienda Nueva', password: 'ClaveNueva123' });
      expect(done.status).toBe(201);
      expect(done.body['user']).toMatchObject({ email, role: 'owner', fullName: 'Dueña Nueva', companyName: 'Tienda Nueva' });
      expect(refreshOf(done)).not.toBe('');

      const tenantId = String(Object(done.body['user'])['tenantId']);
      const subscription = await h.mongo.db.collection('subscriptions').findOne({ tenantId });
      expect(subscription).toMatchObject({ planId: 'plan_free', status: 'trialing' });
      expect((await login(email, 'ClaveNueva123')).status).toBe(200);
      expect((await h.call('GET', '/auth/me', undefined, bearer(done))).body).toMatchObject({ role: 'owner', onboarding: { status: 'not_started' } });
    });

    it('un correo que ya tiene cuenta no recibe código y la respuesta no lo delata', async () => {
      const t = await people();
      const response = await post('/auth/signup', { email: t.emails.owner, ...captcha });
      await h.flushMail();
      expect(response.status).toBe(202);
      expect(lastMail('signup', t.emails.owner)).toBeUndefined();
    });

    it('un código equivocado no abre la sesión de alta', async () => {
      const email = 'codigo-malo@ejemplo.co';
      await post('/auth/signup', { email, ...captcha });
      await h.flushMail();
      const real = String(lastMail('signup', email)?.code);
      const refused = await post('/auth/signup/verify', { email, code: real === '000000' ? '111111' : '000000' });
      expect([refused.status, refused.body['code']]).toEqual([400, 'AUTH_CODE_INVALID']);
      expect(refused.headers['set-cookie'] ?? '').not.toMatch(/signup_session=/);
    });

    it('sin la cookie de alta o con una vencida: 401 AUTH_SIGNUP_SESSION_EXPIRED', async () => {
      const noCookie = await post('/auth/signup/complete', { acceptTerms: true, fullName: 'Alguien', businessName: 'Negocio' });
      expect([noCookie.status, noCookie.body['code']]).toEqual([401, 'AUTH_SIGNUP_SESSION_EXPIRED']);
      const verified = await signup('vencida@ejemplo.co');
      h.clock.advanceMinutes(16);
      const late = await complete(verified, { acceptTerms: true, fullName: 'Alguien', businessName: 'Negocio' });
      expect([late.status, late.body['code']]).toEqual([401, 'AUTH_SIGNUP_SESSION_EXPIRED']);
    });

    it('valida nombre, negocio y contraseña con 422 y no gasta la verificación del correo', async () => {
      const verified = await signup('validar@ejemplo.co');
      const bad = await complete(verified, { acceptTerms: true, fullName: '  ', businessName: 'x', password: 'corta' });
      expect(bad.status).toBe(422);
      const fields = JSON.stringify(bad.body['details']);
      expect(fields).toContain('fullName');
      const ok = await complete(verified, { acceptTerms: true, fullName: 'Persona Válida', businessName: 'Negocio Válido', password: 'ClaveValida123' });
      expect(ok.status).toBe(201);
    });

    it('la sesión de alta es de un solo uso: repetirla no crea otra cuenta', async () => {
      const verified = await signup('una-vez@ejemplo.co');
      const body = { acceptTerms: true, fullName: 'Persona Una', businessName: 'Negocio Uno', password: 'ClaveUna12345' };
      expect((await complete(verified, body)).status).toBe(201);
      expect((await complete(verified, body)).status).toBe(401);
      expect(await h.mongo.db.collection('users').countDocuments({ email: 'una-vez@ejemplo.co' })).toBe(1);
    });

    it('sin contraseña (solo códigos) la cuenta nace sin método de contraseña', async () => {
      const verified = await signup('sin-clave@ejemplo.co');
      const done = await complete(verified, { acceptTerms: true, fullName: 'Sin Clave', businessName: 'Negocio Sin Clave' });
      expect(done.status).toBe(201);
      expect((await h.call('GET', '/auth/me', undefined, bearer(done))).body['methods']).toMatchObject({ password: false });
      expect((await login('sin-clave@ejemplo.co', 'CualquierClave123')).status).toBe(401);
    });
  });

  describe('restablecer la contraseña', () => {
    const forgot = async (email: string) => {
      await post('/auth/forgot-password', { email, ...captcha });
      await h.flushMail();
      return lastMail('reset', email);
    };
    const tokenOf = (resetUrl: string | undefined): string => new URL(String(resetUrl)).searchParams.get('token') ?? '';

    it('con el enlace: cambia la clave y cierra todas las sesiones', async () => {
      const t = await people();
      const session = await login(t.emails.owner);
      const mail = await forgot(t.emails.owner);
      const done = await post('/auth/reset-password', { token: tokenOf(mail?.resetUrl), newPassword: 'Restablecida123' });
      expect(done.status).toBe(200);
      expect((await post('/auth/refresh', undefined, withRefresh(refreshOf(session)))).status).toBe(401);
      expect((await login(t.emails.owner)).status).toBe(401);
      expect((await login(t.emails.owner, 'Restablecida123')).status).toBe(200);
      // El enlace es de un solo uso.
      expect((await post('/auth/reset-password', { token: tokenOf(mail?.resetUrl), newPassword: 'OtraRestable456' })).body['code']).toBe('AUTH_CODE_INVALID');
    });

    it('con el código del correo también', async () => {
      const t = await people();
      const mail = await forgot(t.emails.agent);
      const done = await post('/auth/reset-password', { email: t.emails.agent, code: String(mail?.code), newPassword: 'ConCodigo123' });
      expect(done.status).toBe(200);
      expect((await login(t.emails.agent, 'ConCodigo123')).status).toBe(200);
    });

    it('una contraseña débil se rechaza sin gastar el código', async () => {
      const t = await people();
      const mail = await forgot(t.emails.owner);
      const weak = await post('/auth/reset-password', { token: tokenOf(mail?.resetUrl), newPassword: 'corta' });
      expect(weak.status).toBe(422);
      expect((await post('/auth/reset-password', { token: tokenOf(mail?.resetUrl), newPassword: 'Suficiente123' })).status).toBe(200);
    });

    it('un correo sin cuenta responde 202 y no envía nada; un enlace inventado no sirve', async () => {
      expect(await forgot('nadie-reset@ejemplo.co')).toBeUndefined();
      expect((await post('/auth/reset-password', { token: 'rtok_inventado_1234567890', newPassword: 'Suficiente123' })).body['code']).toBe('AUTH_CODE_INVALID');
    });

    it('verify-code: comprueba el código sin consumirlo y luego se restablece con él', async () => {
      const t = await people();
      const mail = await forgot(t.emails.agent);
      const code = String(mail?.code);
      const ok = await post('/auth/password/verify-code', { email: t.emails.agent, code });
      expect(ok.status).toBe(200);
      expect(ok.body).toEqual({ valid: true });
      // No se consumió: sirve para guardar la contraseña.
      expect((await post('/auth/reset-password', { email: t.emails.agent, code, newPassword: 'ConVerificar123' })).status).toBe(200);
      // Ya consumido: la verificación vuelve a fallar.
      expect((await post('/auth/password/verify-code', { email: t.emails.agent, code })).body['code']).toBe('AUTH_CODE_INVALID');
    });

    it('verify-code: respuesta neutra (cuenta inexistente o código erróneo dan el mismo error) y límite por correo', async () => {
      const t = await people();
      const mail = await forgot(t.emails.owner);
      const wrong = String(mail?.code) === '000000' ? '111111' : '000000';
      const known = await post('/auth/password/verify-code', { email: t.emails.owner, code: wrong });
      const unknown = await post('/auth/password/verify-code', { email: 'nadie@ejemplo.co', code: wrong });
      expect(known.status).toBe(400);
      expect(unknown.status).toBe(400);
      expect(unknown.body['code']).toBe(known.body['code']);
      expect(unknown.body['message']).toBe(known.body['message']);
      // `known` fue el primer fallo del correo; con 4 más suman 5 y el siguiente intento da 429.
      for (let i = 0; i < 4; i += 1) await post('/auth/password/verify-code', { email: t.emails.owner, code: wrong });
      expect((await post('/auth/password/verify-code', { email: t.emails.owner, code: wrong })).status).toBe(429);
    });

    it('verify-code: valida el formato del código', async () => {
      expect((await post('/auth/password/verify-code', { email: 'a@ejemplo.co', code: '12' })).status).toBe(422);
    });

    it('el enlace vence a los 10 minutos', async () => {
      const t = await people();
      const mail = await forgot(t.emails.owner);
      h.clock.advanceMinutes(11);
      expect((await post('/auth/reset-password', { token: tokenOf(mail?.resetUrl), newPassword: 'Suficiente123' })).body['code']).toBe('AUTH_CODE_INVALID');
    });
  });

  it('ninguna respuesta de acceso lleva hashes, códigos ni tokens de refresh en el cuerpo', async () => {
    const t: TestTenant = await people();
    const session = await login(t.emails.owner);
    const me = await h.call('GET', '/auth/me', undefined, bearer(session));
    for (const raw of [session.raw, me.raw]) {
      expect(raw).not.toMatch(/passwordHash|argon2|refreshToken/);
    }
  });
});
