import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';
import type { GoogleIdentityInput, TokenTweaks } from '../../../testing/googleSim.js';

describe('Google OAuth con un proveedor simulado (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let off: Harness;

  beforeAll(async () => {
    h = await startHarness({ google: true });
    off = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
    await off.stop();
  });

  const LINK_BODY = { returnTo: '/acceso/metodos' };
  let ipSeq = 0;
  const nextIp = (): string => `10.77.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  let subSeq = 0;
  const identityOf = (email: string, extra: Partial<GoogleIdentityInput> = {}): GoogleIdentityInput => ({ email, sub: `sub-${(subSeq += 1)}`, name: 'Persona Google', ...extra });
  const people = () => h.newTenant({ users: true });
  const cookieValue = (response: ApiResult, name: string): string => new RegExp(`${name}=([^;]+)`).exec(response.headers['set-cookie'] ?? '')?.[1] ?? '';
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });

  /** Lo que el navegador ve en el último salto: estado y motivo de la pantalla de retorno. */
  const returned = (response: ApiResult): { status: string | null; reason: string | null; path: string } => {
    const location = new URL(response.headers['location'] ?? 'http://sin-ubicacion.test/');
    return { status: location.searchParams.get('status'), reason: location.searchParams.get('reason'), path: location.pathname };
  };

  interface Started {
    cookie: string;
    authorizationUrl: string;
    ip: string;
  }

  const start = async (intent: 'login' | 'signup' = 'login', ip: string = nextIp()): Promise<Started> => {
    const response = await h.call('GET', `/auth/google/start?intent=${intent}`, undefined, {}, ip);
    expect(response.status).toBe(302);
    return { cookie: `oauth_state=${cookieValue(response, 'oauth_state')}`, authorizationUrl: response.headers['location'] ?? '', ip };
  };

  /** Recorrido completo: iniciar, autorizar en Google y volver al callback. */
  const roundTrip = async (identity: GoogleIdentityInput, tweaks: TokenTweaks = {}, begun?: Started): Promise<{ callback: ApiResult; started: Started }> => {
    const started = begun ?? (await start());
    const { code, state } = h.google.authorize(started.authorizationUrl, identity, tweaks);
    const callback = await h.call('GET', `/auth/google/callback?code=${code}&state=${state}`, undefined, { cookie: started.cookie }, started.ip);
    return { callback, started };
  };

  const linkGoogle = async (t: TestTenant, sub: string): Promise<void> => {
    await h.patchDoc('users', t.userIds.owner, { identities: [{ id: `idn_${sub}`, provider: 'google', subject: sub }] });
  };

  describe('inicio', () => {
    it('redirige a Google con PKCE S256, state y nonce, y deja la cookie de enlace httpOnly; sin el secreto del cliente', async () => {
      const response = await h.call('GET', '/auth/google/start?intent=login', undefined, {}, nextIp());
      expect(response.status).toBe(302);
      const url = new URL(response.headers['location'] ?? '');
      expect(url.origin + url.pathname).toBe(h.google.authUrl);
      expect(url.searchParams.get('client_id')).toBe(h.google.clientId);
      expect(url.searchParams.get('response_type')).toBe('code');
      expect(url.searchParams.get('code_challenge_method')).toBe('S256');
      expect(url.searchParams.get('scope')).toBe('openid email profile');
      for (const name of ['state', 'nonce', 'code_challenge']) expect((url.searchParams.get(name) ?? '').length).toBeGreaterThanOrEqual(20);
      expect(response.headers['location']).not.toContain(h.google.clientSecret);
      expect(response.headers['set-cookie']).toMatch(/oauth_state=/);
      expect(response.headers['set-cookie']).toMatch(/HttpOnly/i);
    });

    it('cada inicio genera un state, un nonce y un enlace distintos', async () => {
      const a = new URL((await start()).authorizationUrl);
      const b = new URL((await start()).authorizationUrl);
      expect(a.searchParams.get('state')).not.toBe(b.searchParams.get('state'));
      expect(a.searchParams.get('nonce')).not.toBe(b.searchParams.get('nonce'));
    });

    it('rechaza una intención desconocida', async () => {
      const response = await h.call('GET', '/auth/google/start?intent=admin', undefined, {}, nextIp());
      expect([400, 422]).toContain(response.status);
    });

    it('sin Google configurado responde 502 AUTH_PROVIDER_ERROR y no deja un state guardado', async () => {
      const response = await off.call('GET', '/auth/google/start?intent=login', undefined, {}, nextIp());
      expect([response.status, response.body['code']]).toEqual([502, 'AUTH_PROVIDER_ERROR']);
      expect(await off.mongo.db.collection('oauth_states').countDocuments()).toBe(0);
    });
  });

  describe('retorno', () => {
    it('una identidad ya vinculada abre sesión: refresh en cookie y retorno ok/login', async () => {
      const t = await people();
      const identity = identityOf(t.emails.owner);
      await linkGoogle(t, identity.sub);
      const { callback } = await roundTrip(identity);
      expect(callback.status).toBe(302);
      expect(returned(callback)).toEqual({ status: 'ok', reason: 'login', path: '/acceso/retorno' });
      const refresh = cookieValue(callback, 'refresh');
      expect(refresh.length).toBeGreaterThan(20);
      const session = await h.call('POST', '/auth/refresh', undefined, { cookie: `refresh=${refresh}`, 'x-requested-with': 'salepilot' }, nextIp());
      expect(session.status).toBe(200);
      const me = await h.call('GET', '/auth/me', undefined, bearer(String(session.body['accessToken'])));
      expect(me.body).toMatchObject({ email: t.emails.owner, activeTenantId: t.tenantId });
    });

    it('el intercambio lleva el verificador PKCE y la cookie de enlace se gasta aunque falle', async () => {
      const t = await people();
      const identity = identityOf(t.emails.owner);
      await linkGoogle(t, identity.sub);
      const before = h.google.tokenCalls.length;
      const { callback } = await roundTrip(identity);
      const call = h.google.tokenCalls[before];
      expect(call).toMatchObject({ grant_type: 'authorization_code', client_id: h.google.clientId });
      expect((call?.['code_verifier'] ?? '').length).toBeGreaterThanOrEqual(20);
      expect(callback.headers['set-cookie']).toMatch(/oauth_state=;/);
    });

    it('una persona nueva abre la sesión de alta (sin crear nada) y completa el alta con su negocio; después entra con Google', async () => {
      const email = `nueva-${(subSeq += 1)}@ejemplo.co`;
      const identity = identityOf(email);
      const { callback } = await roundTrip(identity);
      expect(returned(callback)).toMatchObject({ status: 'new', reason: 'google_signup_required' });
      expect(await h.mongo.db.collection('users').countDocuments({ email })).toBe(0);

      const signup = cookieValue(callback, 'signup_session');
      expect(signup.length).toBeGreaterThan(20);
      const done = await h.call('POST', '/auth/signup/complete', { acceptTerms: true, fullName: 'Persona Nueva', businessName: 'Negocio de Google' }, { cookie: `signup_session=${signup}` }, nextIp());
      expect(done.status).toBe(201);
      expect(done.body['user']).toMatchObject({ email, role: 'owner' });
      const user = await h.mongo.db.collection('users').findOne({ email });
      expect(user?.['passwordHash'] ?? null).toBeNull();
      expect(user?.['identities']).toEqual(expect.arrayContaining([expect.objectContaining({ provider: 'google', subject: identity.sub })]));

      const again = await roundTrip(identity);
      expect(returned(again.callback)).toMatchObject({ status: 'ok', reason: 'login' });
    });

    it('un correo que ya tiene cuenta NO se vincula solo: oauth_failed y ninguna sesión', async () => {
      const t = await people();
      const { callback } = await roundTrip(identityOf(t.emails.owner));
      expect(returned(callback)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
      expect(callback.headers['set-cookie'] ?? '').not.toMatch(/refresh=[^;]+/);
      const user = await h.docById('users', t.userIds.owner);
      expect(user?.['identities']).toEqual([]);
    });

    it('Google cancelado (error=access_denied) vuelve con oauth_failed, sin detalle del proveedor', async () => {
      const started = await start();
      const response = await h.call('GET', '/auth/google/callback?error=access_denied&state=x', undefined, { cookie: started.cookie }, started.ip);
      expect(returned(response)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
      expect(response.headers['location']).not.toContain('access_denied');
    });
  });

  describe('state y enlace al navegador', () => {
    it('el state es de un solo uso: repetir el retorno falla', async () => {
      const t = await people();
      const identity = identityOf(t.emails.owner);
      await linkGoogle(t, identity.sub);
      const started = await start();
      const { code, state } = h.google.authorize(started.authorizationUrl, identity);
      const url = `/auth/google/callback?code=${code}&state=${state}`;
      expect(returned(await h.call('GET', url, undefined, { cookie: started.cookie }, started.ip))).toMatchObject({ status: 'ok' });
      expect(returned(await h.call('GET', url, undefined, { cookie: started.cookie }, started.ip))).toMatchObject({ status: 'error', reason: 'oauth_failed' });
    });

    it('sin la cookie de enlace, o con la de otro inicio, falla (otro navegador no puede completar el flujo)', async () => {
      const t = await people();
      const identity = identityOf(t.emails.owner);
      await linkGoogle(t, identity.sub);
      const victim = await start();
      const attacker = await start();
      const { code, state } = h.google.authorize(victim.authorizationUrl, identity);
      const url = `/auth/google/callback?code=${code}&state=${state}`;
      expect(returned(await h.call('GET', url, undefined, {}, nextIp()))).toMatchObject({ status: 'error', reason: 'oauth_failed' });
      const second = h.google.authorize((await start()).authorizationUrl, identity);
      const crossed = await h.call('GET', `/auth/google/callback?code=${second.code}&state=${second.state}`, undefined, { cookie: attacker.cookie }, nextIp());
      expect(returned(crossed)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
    });

    it('un state inventado o vencido falla', async () => {
      const t = await people();
      const identity = identityOf(t.emails.owner);
      await linkGoogle(t, identity.sub);
      const invented = await start();
      const fake = await h.call('GET', '/auth/google/callback?code=x&state=inventado', undefined, { cookie: invented.cookie }, invented.ip);
      expect(returned(fake)).toMatchObject({ status: 'error' });

      const started = await start();
      const { code, state } = h.google.authorize(started.authorizationUrl, identity);
      h.clock.advanceMinutes(11);
      const late = await h.call('GET', `/auth/google/callback?code=${code}&state=${state}`, undefined, { cookie: started.cookie }, started.ip);
      expect(returned(late)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
    });
  });

  describe('id_token inválido', () => {
    const cases: Array<[string, TokenTweaks]> = [
      ['con otro nonce', { nonce: 'nonce-ajeno' }],
      ['para otra aplicación (audiencia)', { audience: 'otra-app.apps.googleusercontent.com' }],
      ['de otro emisor', { issuer: 'https://emisor-falso.test' }],
      ['vencido', { expiresInSeconds: -600 }],
      ['firmado con una llave que Google no publica', { signWithOtherKey: true }],
    ];
    for (const [name, tweaks] of cases) {
      it(`${name}: oauth_failed y nada se crea`, async () => {
        const t = await people();
        const identity = identityOf(t.emails.owner);
        await linkGoogle(t, identity.sub);
        const { callback } = await roundTrip(identity, tweaks);
        expect(returned(callback)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
        expect(callback.headers['set-cookie'] ?? '').not.toMatch(/refresh=[^;]+/);
      });
    }

    it('con el correo sin verificar: oauth_failed (un correo no verificado no prueba nada)', async () => {
      const email = `sinverificar-${(subSeq += 1)}@ejemplo.co`;
      const { callback } = await roundTrip(identityOf(email, { emailVerified: false }));
      expect(returned(callback)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
      expect(await h.mongo.db.collection('users').countDocuments({ email })).toBe(0);
    });

    it('un código reutilizado o que no emitió Google no sirve', async () => {
      const started = await start();
      const reuse = await h.call('GET', '/auth/google/callback?code=code_inventado&state=' + new URL(started.authorizationUrl).searchParams.get('state'), undefined, { cookie: started.cookie }, started.ip);
      expect(returned(reuse)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
    });
  });

  describe('caídas y límites', () => {
    it('con Google caído el retorno falla con oauth_failed y la caída no cuenta contra la IP', async () => {
      const t = await people();
      const identity = identityOf(t.emails.owner);
      await linkGoogle(t, identity.sub);
      const ip = nextIp();
      h.google.down = true;
      for (let i = 0; i < 11; i += 1) {
        const { callback } = await roundTrip(identity, {}, await start('login', ip));
        expect(returned(callback)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
      }
      h.google.down = false;
      const { callback } = await roundTrip(identity, {}, await start('login', ip));
      expect(returned(callback)).toMatchObject({ status: 'ok', reason: 'login' });
    });

    it('10 intentos inválidos desde la misma IP bloquean los siguientes con rate_limited, también los válidos', async () => {
      const t = await people();
      const identity = identityOf(t.emails.owner);
      await linkGoogle(t, identity.sub);
      const ip = nextIp();
      for (let i = 0; i < 10; i += 1) {
        const begun = await start('login', ip);
        await h.call('GET', '/auth/google/callback?code=x&state=invalido', undefined, { cookie: begun.cookie }, ip);
      }
      const { callback } = await roundTrip(identity, {}, await start('login', ip));
      expect(returned(callback)).toMatchObject({ status: 'error', reason: 'rate_limited' });
      // Otra IP no queda afectada.
      const other = await roundTrip(identity);
      expect(returned(other.callback)).toMatchObject({ status: 'ok' });
    });

    it('el tiempo limpia el bloqueo', async () => {
      const t = await people();
      const identity = identityOf(t.emails.owner);
      await linkGoogle(t, identity.sub);
      const ip = nextIp();
      for (let i = 0; i < 10; i += 1) {
        const begun = await start('login', ip);
        await h.call('GET', '/auth/google/callback?code=x&state=invalido', undefined, { cookie: begun.cookie }, ip);
      }
      h.clock.advanceMinutes(16);
      const { callback } = await roundTrip(identity, {}, await start('login', ip));
      expect(returned(callback)).toMatchObject({ status: 'ok', reason: 'login' });
    });
  });

  describe('vincular y desvincular desde Métodos de acceso', () => {
    const signedIn = async (t: TestTenant): Promise<Record<string, string>> => bearer(t.tokens.owner);
    /** Confirma la identidad con la contraseña (reautenticación) y devuelve el token que exigen las acciones sensibles. */
    const reauthTokenFor = async (t: TestTenant): Promise<string> => {
      const session = await h.call('POST', '/auth/login', { email: t.emails.owner, password: TEST_PASSWORD }, {}, nextIp());
      const response = await h.call('POST', '/auth/reauth', { currentPassword: TEST_PASSWORD }, { ...(await signedIn(t)), cookie: `refresh=${cookieValue(session, 'refresh')}`, 'x-requested-with': 'salepilot' }, nextIp());
      expect(response.status).toBe(200);
      return String(response.body['reauthToken']);
    };
    /** Cuerpo de «vincular»: exige confirmar la identidad primero (reautenticación con la contraseña). */
    const linkBodyFor = async (t: TestTenant): Promise<{ returnTo: string; reauthToken: string }> => ({ ...LINK_BODY, reauthToken: await reauthTokenFor(t) });

    it('vincular exige sesión (401 sin ella) y devuelve la dirección de Google con la cookie de enlace', async () => {
      expect((await h.call('POST', '/auth/google/link', LINK_BODY, { 'x-requested-with': 'salepilot' }, nextIp())).status).toBe(401);
      const t = await people();
      const response = await h.call('POST', '/auth/google/link', await linkBodyFor(t), { ...(await signedIn(t)), 'x-requested-with': 'salepilot' }, nextIp());
      expect(response.status).toBe(200);
      expect(String(response.body['authorizationUrl'])).toContain(h.google.authUrl);
      expect(response.headers['set-cookie']).toMatch(/oauth_state=/);
    });

    it('el retorno vincula la identidad a la persona de la sesión (ok/identity_linked) y /auth/me la refleja', async () => {
      const t = await people();
      const ip = nextIp();
      const link = await h.call('POST', '/auth/google/link', await linkBodyFor(t), { ...(await signedIn(t)), 'x-requested-with': 'salepilot' }, ip);
      const identity = identityOf(`cuenta-google-${(subSeq += 1)}@ejemplo.co`);
      const { code, state } = h.google.authorize(String(link.body['authorizationUrl']), identity);
      const callback = await h.call('GET', `/auth/google/callback?code=${code}&state=${state}`, undefined, { cookie: `oauth_state=${cookieValue(link, 'oauth_state')}` }, ip);
      expect(returned(callback)).toMatchObject({ status: 'ok', reason: 'identity_linked' });
      const me = await h.call('GET', '/auth/me', undefined, await signedIn(t));
      expect(me.body['methods']).toMatchObject({ password: true, google: true });
    });

    it('la misma cuenta de Google en otra persona falla sin revelar de quién es', async () => {
      const first = await people();
      const second = await people();
      const identity = identityOf(first.emails.owner);
      await linkGoogle(first, identity.sub);
      const ip = nextIp();
      const link = await h.call('POST', '/auth/google/link', await linkBodyFor(second), { ...(await signedIn(second)), 'x-requested-with': 'salepilot' }, ip);
      const { code, state } = h.google.authorize(String(link.body['authorizationUrl']), identity);
      const callback = await h.call('GET', `/auth/google/callback?code=${code}&state=${state}`, undefined, { cookie: `oauth_state=${cookieValue(link, 'oauth_state')}` }, ip);
      expect(returned(callback)).toMatchObject({ status: 'error', reason: 'oauth_failed' });
      expect(callback.raw).not.toContain(first.emails.owner);
    });

    it('desvincula con contraseña de respaldo; sin otro método responde 409 AUTH_LAST_METHOD; un id ajeno, 404', async () => {
      const t = await people();
      await linkGoogle(t, 'sub-desvincular');
      const base = { ...(await signedIn(t)), 'x-requested-with': 'salepilot' };
      const reauthed = async (): Promise<Record<string, string>> => ({ ...base, 'x-reauth-token': await reauthTokenFor(t) });
      // Sin confirmar la identidad no se desvincula nada.
      const unconfirmed = await h.call('DELETE', '/auth/identities/idn_sub-desvincular', undefined, base);
      expect([unconfirmed.status, unconfirmed.body['code']]).toEqual([403, 'reauth_required']);
      // La confirmación se toma con la contraseña real, antes de vaciar o reemplazar el hash.
      const headers = await reauthed();

      expect((await h.call('DELETE', '/auth/identities/idn_ajena', undefined, headers)).status).toBe(404);

      await h.patchDoc('users', t.userIds.owner, { passwordHash: null });
      const last = await h.call('DELETE', '/auth/identities/idn_sub-desvincular', undefined, headers);
      expect([last.status, last.body['code']]).toEqual([409, 'AUTH_LAST_METHOD']);

      await h.patchDoc('users', t.userIds.owner, { passwordHash: 'x'.repeat(20) });
      expect((await h.call('DELETE', '/auth/identities/idn_sub-desvincular', undefined, headers)).status).toBe(204);
      const me = await h.call('GET', '/auth/me', undefined, await signedIn(t));
      expect(me.body['methods']).toMatchObject({ google: false });
    });
  });
});
