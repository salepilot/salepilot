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
  const reauth = (t: TestTenant, body: unknown): Promise<ApiResult> => h.call('POST', '/auth/reauth', body, auth(t), nextIp());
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

  it('contraseña incorrecta: 401 y no hay token', async () => {
    const t = await h.newTenant({ users: true });
    const wrong = await reauth(t, { currentPassword: 'OtraClave123' });
    expect(wrong.status).toBe(401);
    expect(wrong.body['reauthToken']).toBeUndefined();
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
