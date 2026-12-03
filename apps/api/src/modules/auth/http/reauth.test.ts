import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type ApiResult, type Harness, type TestTenant } from '../../../testing/harness.js';

const CSRF = { 'x-requested-with': 'salepilot' };

describe('reautenticación antes de acciones sensibles (passkeys y Google; API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness({ google: true });
  });
  afterAll(async () => {
    await h.stop();
  });

  let ipSeq = 0;
  const nextIp = (): string => `10.99.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const auth = (t: TestTenant): Record<string, string> => ({ authorization: `Bearer ${t.tokens.owner}`, ...CSRF });
  const login = (t: TestTenant): Promise<ApiResult> => h.call('POST', '/auth/login', { email: t.emails.owner, password: TEST_PASSWORD }, CSRF, nextIp());
  const refreshTokenOf = (session: ApiResult): string => /refresh=([^;]+)/.exec(session.headers['set-cookie'] ?? '')?.[1] ?? '';
  const reauth = async (t: TestTenant, body: unknown): Promise<ApiResult> => {
    const session = await login(t);
    return h.call('POST', '/auth/reauth', body, { ...auth(t), cookie: `refresh=${refreshTokenOf(session)}` }, nextIp());
  };
  const options = (t: TestTenant, reauthToken: string): Promise<ApiResult> => h.call('POST', '/auth/passkeys/options', { reauthToken }, auth(t), nextIp());
  const link = (t: TestTenant, reauthToken: string): Promise<ApiResult> => h.call('POST', '/auth/google/link', { returnTo: '/acceso/metodos', reauthToken }, auth(t), nextIp());

  it('con la contraseña correcta entrega un token de 5 minutos que abre passkeys y Google', async () => {
    const t = await h.newTenant({ users: true });
    const confirmed = await reauth(t, { currentPassword: TEST_PASSWORD });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body['expiresIn']).toBe(300);
    const token = String(confirmed.body['reauthToken']);
    expect((await options(t, token)).status).toBe(200);
    expect((await link(t, token)).status).toBe(200);
  });

  it('se autentica con la cookie (no el access token) y renueva la sesión: access token nuevo y refresh rotado', async () => {
    const t = await h.newTenant({ users: true });
    const session = await login(t);
    const cookie = `refresh=${refreshTokenOf(session)}`;
    // Sin bearer: la cookie basta, también con el access token ya vencido.
    h.clock.advanceMinutes(70);
    const response = await h.call('POST', '/auth/reauth', { currentPassword: TEST_PASSWORD }, { ...CSRF, cookie }, nextIp());
    expect(response.status).toBe(200);
    expect(typeof response.body['reauthToken']).toBe('string');
    expect(typeof response.body['accessToken']).toBe('string');
    expect(response.body['expiresIn']).toBe(300);
    // La cookie presentada se consumió al renovar: ya no sirve para renovar de nuevo.
    expect((await h.call('POST', '/auth/refresh', undefined, { cookie }, nextIp())).status).toBe(401);
  });

  it('contraseña incorrecta: 401, sin token y sin romper la sesión', async () => {
    const t = await h.newTenant({ users: true });
    const session = await login(t);
    const cookie = `refresh=${refreshTokenOf(session)}`;
    const wrong = await h.call('POST', '/auth/reauth', { currentPassword: 'OtraClave123' }, { ...auth(t), cookie }, nextIp());
    expect(wrong.status).toBe(401);
    expect(wrong.body['reauthToken']).toBeUndefined();
    // El intento fallido no renovó: la cookie sigue abriendo una sesión.
    expect((await h.call('POST', '/auth/refresh', undefined, { cookie }, nextIp())).status).toBe(200);
  });

  it('sin sesión, 401', async () => {
    expect((await h.call('POST', '/auth/reauth', { currentPassword: TEST_PASSWORD }, CSRF, nextIp())).status).toBe(401);
  });

  it('el código de recuperación no sirve en una cuenta que ya tiene contraseña', async () => {
    const t = await h.newTenant({ users: true });
    const response = await reauth(t, { reauthCode: '123456' });
    expect(response.status).toBe(400);
    expect(response.body['code']).toBe('AUTH_CODE_INVALID');
  });

  it('un token vencido, alterado o de otra persona da 403 reauth_required', async () => {
    const t = await h.newTenant({ users: true });
    const other = await h.newTenant({ users: true });
    const token = String((await reauth(t, { currentPassword: TEST_PASSWORD })).body['reauthToken']);
    const otherToken = String((await reauth(other, { currentPassword: TEST_PASSWORD })).body['reauthToken']);

    for (const bad of [`${token}x`, `${token.slice(0, -2)}aa`, 'rau_cualquiera', otherToken]) {
      const response = await options(t, bad);
      expect([response.status, response.body['code']]).toEqual([403, 'reauth_required']);
      expect((await link(t, bad)).status).toBe(403);
    }

    h.clock.advanceMinutes(6);
    const expired = await options(t, token);
    expect([expired.status, expired.body['code']]).toEqual([403, 'reauth_required']);
  });

  it('sin el token las acciones sensibles se rechazan', async () => {
    const t = await h.newTenant({ users: true });
    expect((await h.call('POST', '/auth/passkeys/options', {}, auth(t), nextIp())).status).toBe(422);
    expect((await h.call('POST', '/auth/google/link', { returnTo: '/acceso/metodos' }, auth(t), nextIp())).status).toBe(422);
  });
});
