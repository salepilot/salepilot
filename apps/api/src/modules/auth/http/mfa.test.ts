import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { totpCodeAt } from '../../../shared/crypto/totp.js';
import { createSimAuthenticator, type SimAuthenticator } from '../../../testing/authenticator.js';
import { startHarness, TEST_PASSWORD, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';
import { resetMfaBySupport } from '../application/mfaSupport.js';
import { createMongoAuthStore } from '../infrastructure/mongoAuthStore.js';
import { createMongoMfaStore } from '../infrastructure/mongoMfaStore.js';

const CSRF = { 'x-requested-with': 'salepilot' };
const RP_ID = 'localhost';
const ORIGIN = 'http://localhost:5173';

describe('verificación en dos pasos (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startHarness({ google: true });
  });
  afterAll(async () => {
    await h.stop();
  });

  let ipSeq = 0;
  const nextIp = (): string => `10.99.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const people = () => h.newTenant({ users: true });
  const cookieValue = (response: ApiResult, name: string): string => new RegExp(`(?:^|[ ,])${name}=([^;]*)`).exec(response.headers['set-cookie'] ?? '')?.[1] ?? '';
  const bearer = (t: TestTenant): Record<string, string> => ({ authorization: `Bearer ${t.tokens.owner}`, ...CSRF });
  const login = (t: TestTenant) => h.call('POST', '/auth/login', { email: t.emails.owner, password: TEST_PASSWORD }, {}, nextIp());
  const challengeOf = (response: ApiResult): Record<string, string> => ({ cookie: `mfa_challenge=${cookieValue(response, 'mfa_challenge')}` });
  const verify = (challenge: Record<string, string>, body: unknown) => h.call('POST', '/auth/mfa/verify', body, challenge, nextIp());
  const refresh = (token: string) => h.call('POST', '/auth/refresh', undefined, { cookie: `refresh=${token}`, ...CSRF }, nextIp());
  const failure = (response: ApiResult): [number, unknown] => [response.status, response.body['code']];

  /** Avanza a un paso TOTP nuevo y devuelve su código. */
  const freshCode = (secret: string): string => {
    h.clock.advanceMinutes(0.5);
    return String(totpCodeAt(secret, h.clock.now()));
  };
  const wrongCode = (secret: string): string => {
    const valid = [0, -30_000].map((offset) => totpCodeAt(secret, new Date(h.clock.now().getTime() + offset)));
    return ['000000', '111111', '222222'].find((code) => !valid.includes(code)) ?? '333333';
  };

  const reauth = async (t: TestTenant): Promise<string> => {
    const session = await login(t);
    const response = await h.call('POST', '/auth/reauth', { currentPassword: TEST_PASSWORD }, { ...bearer(t), cookie: `refresh=${cookieValue(session, 'refresh')}` }, nextIp());
    expect(response.status).toBe(200);
    return String(response.body['reauthToken']);
  };
  const setup = async (t: TestTenant) => h.call('POST', '/auth/mfa/totp/setup', { reauthToken: await reauth(t) }, bearer(t), nextIp());

  const enable = async (t: TestTenant, headers: Record<string, string> = {}): Promise<{ secret: string; codes: string[] }> => {
    const created = await setup(t);
    expect(created.status).toBe(200);
    const secret = String(created.body['secret']);
    const confirmed = await h.call('POST', '/auth/mfa/totp/confirm', { code: freshCode(secret) }, { ...bearer(t), ...headers }, nextIp());
    expect(confirmed.status).toBe(200);
    return { secret, codes: confirmed.body['recoveryCodes'] as string[] };
  };

  describe('alta', () => {
    it('sin activarla, el acceso funciona como siempre y el estado la muestra disponible y apagada', async () => {
      const t = await people();
      const session = await login(t);
      expect(session.status).toBe(200);
      expect(cookieValue(session, 'refresh').length).toBeGreaterThan(20);
      const status = await h.call('GET', '/auth/mfa', undefined, bearer(t), nextIp());
      expect(status.body).toEqual({ available: true, enabled: false, enabledAt: null, recoveryCodesRemaining: 0 });
    });

    it('exige sesión y reautenticación', async () => {
      const t = await people();
      expect((await h.call('GET', '/auth/mfa', undefined, {}, nextIp())).status).toBe(401);
      expect(failure(await h.call('POST', '/auth/mfa/totp/setup', { reauthToken: 'inventado' }, bearer(t), nextIp()))).toEqual([403, 'reauth_required']);
    });

    it('no queda activada sin un primer código válido, y el secreto no se guarda legible', async () => {
      const t = await people();
      const created = await setup(t);
      const secret = String(created.body['secret']);
      expect(created.body['qrDataUri']).toMatch(/^data:image\/svg\+xml;base64,/);
      expect(created.headers['cache-control']).toBe('no-store');
      const refused = await h.call('POST', '/auth/mfa/totp/confirm', { code: wrongCode(secret) }, bearer(t), nextIp());
      expect(failure(refused)).toEqual([400, 'AUTH_CODE_INVALID']);
      expect((await login(t)).status).toBe(200);
      expect(JSON.stringify(await h.findDocs('mfa_totp', { _id: t.userIds.owner }))).not.toContain(secret);
    });

    it('el secreto pendiente vence a los 10 minutos', async () => {
      const t = await people();
      const secret = String((await setup(t)).body['secret']);
      h.clock.advanceMinutes(11);
      const late = await h.call('POST', '/auth/mfa/totp/confirm', { code: freshCode(secret) }, bearer(t), nextIp());
      expect(failure(late)).toEqual([409, 'mfa_setup_expired']);
    });

    it('al activarla entrega 10 códigos, cierra las demás sesiones, conserva la actual y avisa por correo', async () => {
      const t = await people();
      const here = cookieValue(await login(t), 'refresh');
      const elsewhere = cookieValue(await login(t), 'refresh');
      const { codes } = await enable(t, { cookie: `refresh=${here}` });
      expect(new Set(codes).size).toBe(10);
      expect((await refresh(elsewhere)).status).toBe(401);
      expect((await refresh(here)).status).toBe(200);
      await h.flushMail();
      expect(h.mails.some((mail) => mail.kind === 'platform-notice' && mail.to === t.emails.owner)).toBe(true);
      expect(JSON.stringify(await h.findDocs('mfa_totp', { _id: t.userIds.owner }))).not.toContain(codes[0]);
      expect(failure(await setup(t))).toEqual([409, 'mfa_already_enabled']);
    });
  });

  describe('acceso', () => {
    it('la contraseña responde 202 sin token ni refresh; el código correcto abre la sesión y no se repite', async () => {
      const t = await people();
      const { secret } = await enable(t);
      const first = await login(t);
      expect(first.status).toBe(202);
      expect(first.body).toEqual({ mfaRequired: true, expiresIn: 300 });
      expect(cookieValue(first, 'refresh')).toBe('');
      expect(first.headers['set-cookie']).toMatch(/mfa_challenge=[^;]+;.*HttpOnly/i);
      const code = freshCode(secret);
      const session = await verify(challengeOf(first), { code });
      expect(session.status).toBe(200);
      expect(session.body['accessToken']).toBeTruthy();
      expect(cookieValue(session, 'refresh').length).toBeGreaterThan(20);
      expect(failure(await verify(challengeOf(await login(t)), { code }))).toEqual([400, 'AUTH_CODE_INVALID']);
    });

    it('el reto sirve una sola vez, vence a los 5 minutos y sin cookie no hay nada que verificar', async () => {
      const t = await people();
      const { secret, codes } = await enable(t);
      const used = challengeOf(await login(t));
      expect((await verify(used, { code: freshCode(secret) })).status).toBe(200);
      expect(failure(await verify(used, { recoveryCode: codes[0] }))).toEqual([401, 'AUTH_MFA_CHALLENGE_EXPIRED']);
      const late = challengeOf(await login(t));
      h.clock.advanceMinutes(6);
      expect(failure(await verify(late, { code: freshCode(secret) }))).toEqual([401, 'AUTH_MFA_CHALLENGE_EXPIRED']);
      expect(failure(await verify({}, { code: '123456' }))).toEqual([401, 'AUTH_MFA_CHALLENGE_EXPIRED']);
    });

    it('el sexto intento falla aunque el código sea correcto', async () => {
      const t = await people();
      const { secret } = await enable(t);
      const challenge = challengeOf(await login(t));
      for (let i = 0; i < 5; i += 1) expect(failure(await verify(challenge, { code: wrongCode(secret) }))).toEqual([400, 'AUTH_CODE_INVALID']);
      expect(failure(await verify(challenge, { code: freshCode(secret) }))).toEqual([401, 'AUTH_MFA_CHALLENGE_EXPIRED']);
    });

    it('limita los intentos por cuenta aunque se abran retos nuevos', async () => {
      const t = await people();
      const { secret } = await enable(t);
      const statuses: number[] = [];
      for (let round = 0; round < 4; round += 1) {
        const challenge = challengeOf(await login(t));
        for (let i = 0; i < 5; i += 1) statuses.push((await verify(challenge, { code: wrongCode(secret) })).status);
      }
      expect(statuses).toContain(429);
    });

    it('tras varios fallos avisa una vez, y los códigos de recuperación siguen sirviendo con los de la app bloqueados', async () => {
      const t = await people();
      const { secret, codes } = await enable(t);
      for (let round = 0; round < 4; round += 1) {
        const challenge = challengeOf(await login(t));
        for (let i = 0; i < 5; i += 1) await verify(challenge, { code: wrongCode(secret) });
      }
      await h.flushMail();
      expect(h.mails.filter((mail) => mail.kind === 'platform-notice' && mail.to === t.emails.owner && JSON.stringify(mail).includes('intentos fallidos'))).toHaveLength(1);
      expect((await verify(challengeOf(await login(t)), { recoveryCode: codes[0] })).status).toBe(200);
    });

    it('cambiar la contraseña anula un acceso a medias', async () => {
      const t = await people();
      const { codes } = await enable(t);
      const pending = challengeOf(await login(t));
      const changed = await h.call('PUT', '/auth/password', { currentPassword: TEST_PASSWORD, newPassword: 'NuevaClave456' }, bearer(t), nextIp());
      expect(changed.status).toBe(204);
      expect(failure(await verify(pending, { recoveryCode: codes[0] }))).toEqual([401, 'AUTH_MFA_CHALLENGE_EXPIRED']);
    });

    it('un código de recuperación entra una sola vez, sin importar mayúsculas ni guion', async () => {
      const t = await people();
      const { codes } = await enable(t);
      const recovery = String(codes[0]);
      expect((await verify(challengeOf(await login(t)), { recoveryCode: recovery.toLowerCase().replace('-', '') })).status).toBe(200);
      expect(failure(await verify(challengeOf(await login(t)), { recoveryCode: recovery }))).toEqual([400, 'AUTH_CODE_INVALID']);
      expect((await h.call('GET', '/auth/mfa', undefined, bearer(t), nextIp())).body['recoveryCodesRemaining']).toBe(9);
    });

    it('el código por correo también pide el segundo paso', async () => {
      const t = await people();
      await enable(t);
      await h.call('POST', '/auth/otp/request', { email: t.emails.owner, purpose: 'login', captchaToken: 'captcha-de-prueba' }, {}, nextIp());
      await h.flushMail();
      const code = String([...h.mails].reverse().find((mail) => mail.kind === 'login' && mail.to === t.emails.owner)?.code);
      const outcome = await h.call('POST', '/auth/otp/verify', { email: t.emails.owner, purpose: 'login', code }, {}, nextIp());
      expect(outcome.status).toBe(202);
      expect(outcome.body['accessToken']).toBeUndefined();
      expect(cookieValue(outcome, 'refresh')).toBe('');
    });

    it('Google también: vuelve con mfa_required y la cookie del reto, sin refresh', async () => {
      const t = await people();
      await enable(t);
      await h.patchDoc('users', t.userIds.owner, { identities: [{ id: 'idn_mfa', provider: 'google', subject: 'sub-mfa' }] });
      const ip = nextIp();
      const start = await h.call('GET', '/auth/google/start?intent=login', undefined, {}, ip);
      const { code, state } = h.google.authorize(start.headers['location'] ?? '', { email: t.emails.owner, sub: 'sub-mfa', name: 'Persona' }, {});
      const callback = await h.call('GET', `/auth/google/callback?code=${code}&state=${state}`, undefined, { cookie: `oauth_state=${cookieValue(start, 'oauth_state')}` }, ip);
      const location = new URL(callback.headers['location'] ?? '');
      expect([location.searchParams.get('status'), location.searchParams.get('reason')]).toEqual(['ok', 'mfa_required']);
      expect(cookieValue(callback, 'refresh')).toBe('');
      expect(cookieValue(callback, 'mfa_challenge').length).toBeGreaterThan(20);
    });

    const enrollPasskey = async (t: TestTenant): Promise<SimAuthenticator> => {
      const device = createSimAuthenticator();
      const options = await h.call('POST', '/auth/passkeys/options', { reauthToken: await reauth(t) }, bearer(t), nextIp());
      const challenge = String(Object(options.body['publicKey'])['challenge']);
      const created = await h.call('POST', '/auth/passkeys', { challengeId: options.body['challengeId'], name: 'Portátil', credential: device.create({ challenge, rpId: RP_ID, origin: ORIGIN }) }, bearer(t), nextIp());
      expect(created.status).toBe(201);
      return device;
    };
    const passkeyLogin = async (t: TestTenant, device: SimAuthenticator, userNotVerified: boolean) => {
      const options = await h.call('POST', '/auth/passkey/options', undefined, {}, nextIp());
      const challenge = String(Object(options.body['publicKey'])['challenge']);
      const credential = device.get({ challenge, rpId: RP_ID, origin: ORIGIN, userHandle: Buffer.from(t.userIds.owner).toString('base64url') }, { userNotVerified });
      return h.call('POST', '/auth/passkey/verify', { challengeId: options.body['challengeId'], credential }, {}, nextIp());
    };

    it('una passkey que verificó a la persona entra directo; sin esa verificación pide el segundo paso', async () => {
      const t = await people();
      const device = await enrollPasskey(t);
      await enable(t);
      expect((await passkeyLogin(t, device, false)).status).toBe(200);
      const unverified = await passkeyLogin(t, device, true);
      expect(unverified.status).toBe(202);
      expect(cookieValue(unverified, 'refresh')).toBe('');
    });
  });

  describe('baja, códigos nuevos y soporte', () => {
    it('desactivar exige reautenticación y un factor válido', async () => {
      const t = await people();
      const { secret } = await enable(t);
      const disable = (body: unknown) => h.call('POST', '/auth/mfa/totp/disable', body, bearer(t), nextIp());
      expect(failure(await disable({ reauthToken: 'inventado', code: freshCode(secret) }))).toEqual([403, 'reauth_required']);
      const reauthToken = await reauth(t);
      expect(failure(await disable({ reauthToken, code: wrongCode(secret) }))).toEqual([400, 'AUTH_CODE_INVALID']);
      expect((await disable({ reauthToken: await reauth(t), code: freshCode(secret) })).status).toBe(204);
      expect((await login(t)).status).toBe(200);
    });

    it('generar códigos nuevos invalida los anteriores', async () => {
      const t = await people();
      const { secret, codes } = await enable(t);
      const renewed = await h.call('POST', '/auth/mfa/recovery-codes', { reauthToken: await reauth(t), code: freshCode(secret) }, bearer(t), nextIp());
      expect(renewed.status).toBe(200);
      expect(failure(await verify(challengeOf(await login(t)), { recoveryCode: codes[0] }))).toEqual([400, 'AUTH_CODE_INVALID']);
      expect((await verify(challengeOf(await login(t)), { recoveryCode: (renewed.body['recoveryCodes'] as string[])[0] })).status).toBe(200);
    });

    it('soporte la retira, cierra las sesiones y deja registro', async () => {
      const t = await people();
      const here = cookieValue(await login(t), 'refresh');
      await enable(t, { cookie: `refresh=${here}` });
      const deps = { store: createMongoAuthStore(h.mongo.db), mfa: createMongoMfaStore(h.mongo.db) };
      const input = { email: t.emails.owner, operator: 'soporte-1', reason: 'Caso 123: identidad verificada' };
      expect(await resetMfaBySupport(deps, input, h.clock.now())).toBe('reset');
      expect(await resetMfaBySupport(deps, input, h.clock.now())).toBe('not_enabled');
      expect(await resetMfaBySupport(deps, { ...input, email: 'nadie@ejemplo.co' }, h.clock.now())).toBe('user_not_found');
      expect((await refresh(here)).status).toBe(401);
      expect((await login(t)).status).toBe(200);
      expect(await h.countDocs('mfa_events', { userId: t.userIds.owner, type: 'support_reset' })).toBe(1);
    });
  });
});
