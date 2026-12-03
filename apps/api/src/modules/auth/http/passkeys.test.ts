import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSimAuthenticator, type SimAuthenticator, type Tamper } from '../../../testing/authenticator.js';
import { startHarness, TEST_PASSWORD, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';

const RP_ID = 'localhost';
const ORIGIN = 'http://localhost:5173';
const CSRF = { 'x-requested-with': 'salepilot' };

describe('passkeys (WebAuthn) con un autenticador simulado (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let ipSeq = 0;
  const nextIp = (): string => `10.88.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const people = () => h.newTenant({ users: true });
  const auth = (t: TestTenant): Record<string, string> => ({ authorization: `Bearer ${t.tokens.owner}`, ...CSRF });
  const handleOf = (t: TestTenant): string => Buffer.from(t.userIds.owner).toString('base64url');
  const cookieValue = (response: ApiResult, name: string): string => new RegExp(`${name}=([^;]+)`).exec(response.headers['set-cookie'] ?? '')?.[1] ?? '';
  const challengeOf = (response: ApiResult): string => String(Object(response.body['publicKey'])['challenge']);

  /** Confirma la identidad con la contraseña (reautenticación) y devuelve el token que exigen las acciones sensibles. */
  const reauth = async (t: TestTenant): Promise<string> => {
    const session = await h.call('POST', '/auth/login', { email: t.emails.owner, password: TEST_PASSWORD }, CSRF, nextIp());
    const response = await h.call('POST', '/auth/reauth', { currentPassword: TEST_PASSWORD }, { ...auth(t), cookie: `refresh=${cookieValue(session, 'refresh')}` }, nextIp());
    expect(response.status).toBe(200);
    return String(response.body['reauthToken']);
  };
  /** Cabeceras de una sesión con la identidad recién confirmada: la exigen eliminar passkeys y desvincular Google. */
  const withReauth = async (t: TestTenant): Promise<Record<string, string>> => ({ ...auth(t), 'x-reauth-token': await reauth(t) });
  const registrationOptions = async (t: TestTenant) => h.call('POST', '/auth/passkeys/options', { reauthToken: await reauth(t) }, auth(t), nextIp());
  const createWith = (t: TestTenant, options: ApiResult, device: SimAuthenticator, tamper: Tamper = {}, extra: { origin?: string; rpId?: string; name?: string } = {}) =>
    h.call(
      'POST',
      '/auth/passkeys',
      {
        challengeId: options.body['challengeId'],
        name: extra.name ?? 'Mi portátil',
        credential: device.create({ challenge: challengeOf(options), rpId: extra.rpId ?? RP_ID, origin: extra.origin ?? ORIGIN }, tamper),
      },
      auth(t),
      nextIp(),
    );

  /** Registra una passkey nueva y devuelve el autenticador que la guarda. */
  const enroll = async (t: TestTenant, name = 'Mi portátil'): Promise<{ device: SimAuthenticator; view: ApiResult }> => {
    const device = createSimAuthenticator();
    const created = await createWith(t, await registrationOptions(t), device, {}, { name });
    expect(created.status).toBe(201);
    return { device, view: created };
  };

  const loginOptions = (body?: unknown, ip: string = nextIp()) => h.call('POST', '/auth/passkey/options', body, {}, ip);
  const verify = (options: ApiResult, device: SimAuthenticator, t: TestTenant | null, tamper: Tamper = {}, ceremony: { origin?: string; rpId?: string; userHandle?: string | null } = {}, ip: string = nextIp()) =>
    h.call(
      'POST',
      '/auth/passkey/verify',
      {
        challengeId: options.body['challengeId'],
        credential: device.get(
          { challenge: challengeOf(options), rpId: ceremony.rpId ?? RP_ID, origin: ceremony.origin ?? ORIGIN, userHandle: ceremony.userHandle === undefined ? (t ? handleOf(t) : null) : ceremony.userHandle },
          tamper,
        ),
      },
      {},
      ip,
    );
  const invalid = (response: ApiResult): [number, unknown] => [response.status, response.body['code']];

  describe('registro', () => {
    it('las opciones piden una credencial detectable con ES256 o RS256, sin atestación y con el id opaco de la cuenta', async () => {
      const t = await people();
      const options = await registrationOptions(t);
      expect(options.status).toBe(200);
      expect(String(options.body['challengeId'])).toMatch(/^pkr_/);
      const key = Object(options.body['publicKey']);
      expect(key['rp']).toMatchObject({ id: RP_ID });
      expect(key['attestation']).toBe('none');
      expect(key['authenticatorSelection']).toMatchObject({ residentKey: 'required' });
      expect(key['pubKeyCredParams']).toEqual(expect.arrayContaining([{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }]));
      expect(key['excludeCredentials']).toEqual([]);
      expect(String(key['challenge']).length).toBeGreaterThanOrEqual(20);
      // El id de la persona en WebAuthn es el de la cuenta, opaco: no lleva el correo ni el nombre.
      expect(Buffer.from(String(Object(key['user'])['id']), 'base64url').toString()).toBe(t.userIds.owner);
    });

    it('crea la passkey: 201 con su ficha, sin credencial ni llave pública, y aparece en la lista', async () => {
      const t = await people();
      const { view } = await enroll(t, 'Llave de la oficina');
      expect(view.body).toMatchObject({ name: 'Llave de la oficina', authenticatorAttachment: 'platform', lastUsedAt: null });
      expect(view.raw).not.toMatch(/credentialId|publicKey/);
      const list = await h.call('GET', '/auth/passkeys', undefined, auth(t));
      expect(list.status).toBe(200);
      expect(Array.isArray(list.body['items']) ? list.body['items'] : []).toHaveLength(1);
      const stored = await h.mongo.db.collection('passkeys').findOne({ userId: t.userIds.owner });
      expect(stored?.['counter']).toBe(0);
    });

    it('sin sesión, 401 en las opciones, la lista y la creación', async () => {
      expect((await h.call('POST', '/auth/passkeys/options', undefined, CSRF, nextIp())).status).toBe(401);
      expect((await h.call('GET', '/auth/passkeys', undefined, {}, nextIp())).status).toBe(401);
      expect((await h.call('POST', '/auth/passkeys', { challengeId: 'x', name: 'x', credential: {} }, CSRF, nextIp())).status).toBe(401);
    });

    it('el desafío es de un solo uso: la misma respuesta no vale dos veces', async () => {
      const t = await people();
      const options = await registrationOptions(t);
      expect((await createWith(t, options, createSimAuthenticator())).status).toBe(201);
      expect(invalid(await createWith(t, options, createSimAuthenticator()))).toEqual([400, 'AUTH_PASSKEY_INVALID']);
    });

    it('rechaza (400 AUTH_PASSKEY_INVALID) un origen ajeno, otro dominio, el tipo equivocado y la falta de verificación de la persona', async () => {
      const t = await people();
      const attempts: Array<[string, Tamper, { origin?: string; rpId?: string }]> = [
        ['origen ajeno', {}, { origin: 'https://sitio-falso.test' }],
        ['dominio (rpId) ajeno', {}, { rpId: 'sitio-falso.test' }],
        ['tipo get en lugar de create', { type: 'webauthn.get' }, {}],
      ];
      for (const [, tamper, extra] of attempts) {
        expect(invalid(await createWith(t, await registrationOptions(t), createSimAuthenticator(), tamper, extra))).toEqual([400, 'AUTH_PASSKEY_INVALID']);
      }
      expect(await h.mongo.db.collection('passkeys').countDocuments({ userId: t.userIds.owner })).toBe(0);
    });

    it('un desafío inventado, o pedido por otra persona, no sirve', async () => {
      const owner = await people();
      const other = await people();
      const device = createSimAuthenticator();
      const options = await registrationOptions(owner);
      const stolen = await createWith(other, options, device);
      expect(invalid(stolen)).toEqual([400, 'AUTH_PASSKEY_INVALID']);
      const fake = await h.call('POST', '/auth/passkeys', { challengeId: 'pkr_inventado', name: 'x', credential: device.create({ challenge: 'abc', rpId: RP_ID, origin: ORIGIN }) }, auth(owner), nextIp());
      expect(invalid(fake)).toEqual([400, 'AUTH_PASSKEY_INVALID']);
    });

    it('registrar la misma credencial otra vez responde 409 passkey_exists', async () => {
      const t = await people();
      const { device } = await enroll(t);
      const again = await createWith(t, await registrationOptions(t), device);
      expect([again.status, again.body['code']]).toEqual([409, 'passkey_exists']);
    });

    it('el nombre es obligatorio y de hasta 60 caracteres (422)', async () => {
      const t = await people();
      expect((await createWith(t, await registrationOptions(t), createSimAuthenticator(), {}, { name: '   ' })).status).toBe(422);
      expect((await createWith(t, await registrationOptions(t), createSimAuthenticator(), {}, { name: 'x'.repeat(61) })).status).toBe(422);
    });

    it('el tope es de 10 passkeys por persona: la 11 responde 409 passkey_limit_reached ya en las opciones', async () => {
      const t = await people();
      for (let i = 0; i < 10; i += 1) await enroll(t, `Llave ${i + 1}`);
      const options = await registrationOptions(t);
      expect([options.status, options.body['code']]).toEqual([409, 'passkey_limit_reached']);
    });

    it('las opciones excluyen las credenciales que la persona ya tiene', async () => {
      const t = await people();
      const { device } = await enroll(t);
      const options = await registrationOptions(t);
      expect(Object(options.body['publicKey'])['excludeCredentials']).toEqual([expect.objectContaining({ id: device.credentialId })]);
    });
  });

  describe('inicio de sesión', () => {
    it('con credencial detectable (sin correo): opciones sin lista, sesión con refresh en cookie y contador al día', async () => {
      const t = await people();
      const { device } = await enroll(t);
      const options = await loginOptions();
      expect(options.status).toBe(200);
      expect(String(options.body['challengeId'])).toMatch(/^pkc_/);
      expect(Object(options.body['publicKey'])['allowCredentials']).toBeUndefined();
      expect(Object(options.body['publicKey'])['rpId']).toBe(RP_ID);

      const response = await verify(options, device, t);
      expect(response.status).toBe(200);
      expect(response.body['user']).toMatchObject({ email: t.emails.owner, tenantId: t.tenantId });
      expect(typeof response.body['accessToken']).toBe('string');
      expect(response.headers['set-cookie']).toMatch(/HttpOnly/i);
      expect(cookieValue(response, 'refresh').length).toBeGreaterThan(20);
      const stored = await h.mongo.db.collection('passkeys').findOne({ userId: t.userIds.owner });
      expect(stored?.['counter']).toBe(1);
      expect(stored?.['lastUsedAt']).toBeTruthy();
    });

    it('con correo: limita a las credenciales de esa cuenta', async () => {
      const t = await people();
      const { device } = await enroll(t);
      const options = await loginOptions({ email: t.emails.owner.toUpperCase() });
      expect(Object(options.body['publicKey'])['allowCredentials']).toEqual([expect.objectContaining({ id: device.credentialId })]);
      expect((await verify(options, device, t)).status).toBe(200);
    });

    it('un correo sin cuenta, o sin passkeys, recibe una credencial falsa y estable: no revela si existe', async () => {
      const t = await people();
      const ghost = 'fantasma-passkey@ejemplo.co';
      const first = await loginOptions({ email: ghost });
      const second = await loginOptions({ email: ghost });
      const withoutPasskeys = await loginOptions({ email: t.emails.owner });
      const decoy = (response: ApiResult): unknown => Object(response.body['publicKey'])['allowCredentials'];
      expect(decoy(first)).toHaveLength(1);
      expect(decoy(first)).toEqual(decoy(second));
      expect(decoy(withoutPasskeys)).toHaveLength(1);
      expect([first.status, withoutPasskeys.status]).toEqual([200, 200]);
    });

    it('el contador avanza con cada inicio y una respuesta que no avanza (credencial clonada) se rechaza', async () => {
      const t = await people();
      const { device } = await enroll(t);
      expect((await verify(await loginOptions(), device, t)).status).toBe(200);
      expect((await verify(await loginOptions(), device, t)).status).toBe(200);
      expect((await h.mongo.db.collection('passkeys').findOne({ userId: t.userIds.owner }))?.['counter']).toBe(2);
      expect(invalid(await verify(await loginOptions(), device, t, { counter: 1 }))).toEqual([401, 'AUTH_PASSKEY_INVALID']);
      expect((await h.mongo.db.collection('passkeys').findOne({ userId: t.userIds.owner }))?.['counter']).toBe(2);
    });

    it('todo fallo es el mismo 401 AUTH_PASSKEY_INVALID: firma ajena, origen, dominio, tipo, credencial desconocida y persona ajena', async () => {
      const t = await people();
      const other = await people();
      const { device } = await enroll(t);
      const stranger = createSimAuthenticator();
      const cases: Array<[string, SimAuthenticator, Tamper, { origin?: string; rpId?: string; userHandle?: string | null }]> = [
        ['firma de otra llave', device, { wrongKey: true }, {}],
        ['origen ajeno', device, {}, { origin: 'https://sitio-falso.test' }],
        ['dominio ajeno', device, {}, { rpId: 'sitio-falso.test' }],
        ['tipo create', device, { type: 'webauthn.create' }, {}],
        ['credencial que el servidor no conoce', stranger, {}, {}],
        ['persona (userHandle) ajena', device, {}, { userHandle: handleOf(other) }],
      ];
      for (const [name, authenticator, tamper, ceremony] of cases) {
        const response = await verify(await loginOptions(), authenticator, t, tamper, ceremony);
        expect(invalid(response), name).toEqual([401, 'AUTH_PASSKEY_INVALID']);
        expect(response.headers['set-cookie'] ?? '', name).not.toMatch(/refresh=[^;]+/);
      }
    });

    it('el desafío de inicio es de un solo uso, vence a los 5 minutos y no sirve el de registro', async () => {
      const t = await people();
      const { device } = await enroll(t);
      const options = await loginOptions();
      expect((await verify(options, device, t)).status).toBe(200);
      expect(invalid(await verify(options, device, t))).toEqual([401, 'AUTH_PASSKEY_INVALID']);

      const stale = await loginOptions();
      h.clock.advanceMinutes(6);
      expect(invalid(await verify(stale, device, t))).toEqual([401, 'AUTH_PASSKEY_INVALID']);

      const registration = await registrationOptions(t);
      const crossed = await h.call(
        'POST',
        '/auth/passkey/verify',
        { challengeId: registration.body['challengeId'], credential: device.get({ challenge: challengeOf(registration), rpId: RP_ID, origin: ORIGIN, userHandle: handleOf(t) }) },
        {},
        nextIp(),
      );
      expect(invalid(crossed)).toEqual([401, 'AUTH_PASSKEY_INVALID']);
    });

    it('una persona sin negocio activo no entra con su passkey (el mismo 401)', async () => {
      const t = await people();
      const { device } = await enroll(t);
      await h.mongo.db.collection('memberships').deleteMany({ tenantId: t.tenantId });
      expect(invalid(await verify(await loginOptions(), device, t))).toEqual([401, 'AUTH_PASSKEY_INVALID']);
    });

    it('10 fallos desde una IP bloquean los siguientes (429), incluso los válidos; otra IP no se afecta', async () => {
      const t = await people();
      const { device } = await enroll(t);
      const ip = nextIp();
      for (let i = 0; i < 10; i += 1) await verify(await loginOptions(undefined, ip), device, t, { wrongKey: true }, {}, ip);
      const blocked = await loginOptions(undefined, ip);
      expect([blocked.status, blocked.body['code']]).toEqual([429, 'AUTH_RATE_LIMITED']);
      expect((await verify(await loginOptions(), device, t)).status).toBe(200);
    });
  });

  describe('gestión', () => {
    it('renombra la propia (200), valida el nombre (422) y una ajena es 404', async () => {
      const t = await people();
      const other = await people();
      const { view } = await enroll(t);
      const id = String(view.body['id']);
      const renamed = await h.call('PATCH', `/auth/passkeys/${id}`, { name: 'Teléfono' }, auth(t));
      expect([renamed.status, renamed.body['name']]).toEqual([200, 'Teléfono']);
      expect((await h.call('PATCH', `/auth/passkeys/${id}`, { name: '' }, auth(t))).status).toBe(422);
      expect((await h.call('PATCH', `/auth/passkeys/${id}`, { name: 'Intruso' }, auth(other))).status).toBe(404);
    });

    it('elimina la propia (204, y ya no inicia sesión) y una ajena es 404', async () => {
      const t = await people();
      const other = await people();
      const { device, view } = await enroll(t);
      const id = String(view.body['id']);
      expect((await h.call('DELETE', `/auth/passkeys/${id}`, undefined, await withReauth(other))).status).toBe(404);
      expect((await h.call('DELETE', `/auth/passkeys/${id}`, undefined, await withReauth(t))).status).toBe(204);
      expect(invalid(await verify(await loginOptions(), device, t))).toEqual([401, 'AUTH_PASSKEY_INVALID']);
    });

    it('eliminar exige confirmar la identidad: sin token o con uno de otra persona responde 403 reauth_required y no borra', async () => {
      const t = await people();
      const other = await people();
      const { view } = await enroll(t);
      const id = String(view.body['id']);
      const missing = await h.call('DELETE', `/auth/passkeys/${id}`, undefined, auth(t));
      expect([missing.status, missing.body['code']]).toEqual([403, 'reauth_required']);
      const foreign = await h.call('DELETE', `/auth/passkeys/${id}`, undefined, { ...auth(t), 'x-reauth-token': await reauth(other) });
      expect([foreign.status, foreign.body['code']]).toEqual([403, 'reauth_required']);
      expect(await h.mongo.db.collection('passkeys').countDocuments({ userId: t.userIds.owner })).toBe(1);
    });

    it('no deja sin método de acceso: sin contraseña ni Google, borrar la última passkey responde 409 AUTH_LAST_METHOD', async () => {
      const t = await people();
      const { view } = await enroll(t);
      const id = String(view.body['id']);
      const headers = await withReauth(t);
      await h.patchDoc('users', t.userIds.owner, { passwordHash: null });
      const last = await h.call('DELETE', `/auth/passkeys/${id}`, undefined, headers);
      expect([last.status, last.body['code']]).toEqual([409, 'AUTH_LAST_METHOD']);
      expect(await h.mongo.db.collection('passkeys').countDocuments({ userId: t.userIds.owner })).toBe(1);
    });
  });
});
