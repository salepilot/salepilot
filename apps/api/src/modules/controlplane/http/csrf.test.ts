import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';

/** Anti-CSRF del Control Plane (R10-CP-05): cabecera `X-Requested-With: SalePilot-Client` en toda mutación `/cp/*`. */
describe('Control Plane: anti-CSRF', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let ipSeq = 0;
  const ip = (): string => `10.88.0.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });

  it.each([
    ['login', '/cp/auth/login', { email: 'a@cp.test', password: 'ClaveDelControl2026' }],
    ['MFA', '/cp/auth/mfa/verify', { mfaToken: 'x', code: '000000' }],
    ['refresh', '/cp/auth/refresh', undefined],
    ['logout', '/cp/auth/logout', undefined],
  ])('rechaza %s sin la cabecera con 403 y el error del catálogo', async (_name, path, body) => {
    for (const headers of [{ 'x-requested-with': '' }, { 'x-requested-with': 'XMLHttpRequest' }]) {
      const res = await h.call('POST', path, body, headers, ip());
      expect(res.status).toBe(403);
      expect(res.body['code']).toBe('forbidden');
      expect(typeof res.body['message']).toBe('string');
      expect(typeof res.body['requestId']).toBe('string');
    }
  });

  it('con la cabecera, el acceso continúa y GET no la exige', async () => {
    const account = await h.newCpAccount();
    const session = await h.cpLogin(account, ip());
    expect(session.accessToken).not.toBe('');
    const me = await h.call('GET', '/cp/auth/me', undefined, bearer(session.accessToken), ip());
    expect(me.status).toBe(200);
  });

  it('una mutación autenticada sin la cabecera se rechaza antes de tocar el recurso', async () => {
    const account = await h.newCpAccount();
    const session = await h.cpLogin(account, ip());
    const res = await h.call(
      'PUT',
      `/cp/accounts/${account.id}/role`,
      { role: 'DEVELOPER' },
      { ...bearer(session.accessToken), 'idempotency-key': 'csrf-test-key-1', 'x-requested-with': '' },
      ip(),
    );
    expect(res.status).toBe(403);
  });

  it('un Origin ajeno se rechaza cuando hay lista de orígenes', async () => {
    const strict = await startHarness({ corsOrigins: ['https://admin.salepilot.co'] });
    try {
      const ok = await strict.call('POST', '/cp/auth/refresh', undefined, { origin: 'https://admin.salepilot.co' }, ip());
      expect(ok.status).toBe(401);
      const bad = await strict.call('POST', '/cp/auth/refresh', undefined, { origin: 'https://evil.example' }, ip());
      expect(bad.status).toBe(403);
    } finally {
      await strict.stop();
    }
  });
});
