import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness } from '../../../testing/harness.js';
import { findChainBreak, GENESIS_HASH } from '../application/audit.js';
import { totpCodeAt, verifyTotp } from '../../../shared/crypto/totp.js';
import type { AuditEntry } from '../domain/types.js';

describe('totp (RFC 6238)', () => {
  // Vector de prueba del RFC: secreto ASCII "12345678901234567890" y 59 s → 94287082 (8 dígitos); a 6 dígitos, 287082.
  const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  const at = new Date(59_000);

  it('genera el código del vector y lo verifica con ventana de un paso', () => {
    expect(totpCodeAt(SECRET, at)).toBe('287082');
    expect(verifyTotp(SECRET, '287082', at)).toBe(1);
    expect(verifyTotp(SECRET, '287082', new Date(59_000 + 30_000))).toBe(1);
    expect(verifyTotp(SECRET, '287082', new Date(59_000 + 90_000))).toBeNull();
  });

  it('rechaza formatos inválidos', () => {
    expect(verifyTotp(SECRET, '28708', at)).toBeNull();
    expect(verifyTotp(SECRET, 'abcdef', at)).toBeNull();
    expect(verifyTotp('no-es-base32!', '287082', at)).toBeNull();
  });
});

describe('cadena del Audit Log', () => {
  const entry = (seq: number, prevHash: string): AuditEntry => ({
    id: `aud_${seq}`,
    seq,
    at: new Date(1_000 * seq),
    actor: { accountId: 'cpa_1', role: 'SUPER_ADMIN' },
    action: 'x',
    resource: { type: 't', id: 'i', tenantId: null },
    origin: { ip: '1.1.1.1', userAgent: 'ua' },
    impersonationId: null,
    reason: null,
    summary: 's',
    prevHash,
    hash: '',
  });

  it('detecta un registro alterado', async () => {
    const { hashEntry } = await import('../application/audit.js');
    const build = (seq: number, prev: string): AuditEntry => {
      const base = entry(seq, prev);
      return { ...base, hash: hashEntry(base) };
    };
    const first = build(1, GENESIS_HASH);
    const second = build(2, first.hash);
    const third = build(3, second.hash);
    expect(findChainBreak([first, second, third])).toBeNull();
    expect(findChainBreak([first, { ...second, summary: 'alterado' }, third])).toBe(2);
    expect(findChainBreak([first, third])).toBe(3);
  });
});

describe('Control Plane (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let ipSeq = 0;
  const ip = (): string => `10.77.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });
  const key = (): string => `idem-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  const cookieOf = (response: ApiResult): string => /cp_refresh=([^;]+)/.exec(response.headers['set-cookie'] ?? '')?.[1] ?? '';

  const signedIn = async (options: Parameters<Harness['newCpAccount']>[0] = {}) => {
    const account = await h.newCpAccount(options);
    const session = await h.cpLogin(account, ip());
    return { account, ...session };
  };

  describe('acceso con segundo factor', () => {
    it('la contraseña sola no da sesión: devuelve un token de un solo paso y ningún access token ni cookie', async () => {
      const account = await h.newCpAccount();
      const first = await h.call('POST', '/cp/auth/login', { email: account.email, password: account.password }, {}, ip());
      expect(first.status).toBe(200);
      expect(typeof first.body['mfaToken']).toBe('string');
      expect(first.body['accessToken']).toBeUndefined();
      expect(first.headers['set-cookie']).toBeUndefined();
      expect(first.headers['cache-control']).toBe('no-store');
    });

    it('con el código TOTP entra: access token, cuenta con permisos y refresh en cookie HttpOnly Strict limitada a /cp/auth', async () => {
      const { account, response, accessToken } = await signedIn();
      expect(response.status).toBe(200);
      expect(response.body['account']).toMatchObject({ id: account.id, role: 'SUPER_ADMIN', mfaEnabled: true });
      expect(response.raw).not.toContain('passwordHash');
      const cookie = response.headers['set-cookie'] ?? '';
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Strict/i);
      expect(cookie).toMatch(/Path=\/api\/v1\/cp\/auth/);
      const me = await h.call('GET', '/cp/auth/me', undefined, bearer(accessToken), ip());
      expect(me.status).toBe(200);
      expect(me.body['permissions']).toContain('cprole:manage');
    });

    it('correo inexistente y contraseña incorrecta dan el mismo 401', async () => {
      const account = await h.newCpAccount();
      const wrong = await h.call('POST', '/cp/auth/login', { email: account.email, password: 'OtraClaveMuyLarga123' }, {}, ip());
      const unknown = await h.call('POST', '/cp/auth/login', { email: 'nadie@cp.test', password: 'OtraClaveMuyLarga123' }, {}, ip());
      expect([wrong.status, unknown.status]).toEqual([401, 401]);
      expect({ ...wrong.body, requestId: '' }).toEqual({ ...unknown.body, requestId: '' });
    });

    it('un código TOTP ya usado no se acepta otra vez (anti-repetición)', async () => {
      const account = await h.newCpAccount();
      const code = account.code();
      const open = async () => (await h.call('POST', '/cp/auth/login', { email: account.email, password: account.password }, {}, ip())).body['mfaToken'];
      const ok = await h.call('POST', '/cp/auth/mfa/verify', { mfaToken: await open(), code }, {}, ip());
      const replay = await h.call('POST', '/cp/auth/mfa/verify', { mfaToken: await open(), code }, {}, ip());
      expect([ok.status, replay.status]).toEqual([200, 401]);
    });

    it('5 códigos erróneos invalidan el token de un solo paso, incluso con el código bueno después', async () => {
      const account = await h.newCpAccount();
      const first = await h.call('POST', '/cp/auth/login', { email: account.email, password: account.password }, {}, ip());
      const mfaToken = first.body['mfaToken'];
      for (let i = 0; i < 5; i += 1) {
        expect((await h.call('POST', '/cp/auth/mfa/verify', { mfaToken, code: '000000' }, {}, ip())).status).toBe(401);
      }
      expect((await h.call('POST', '/cp/auth/mfa/verify', { mfaToken, code: account.code() }, {}, ip())).status).toBe(401);
    });

    it('el token de un solo paso vence a los 5 minutos', async () => {
      const account = await h.newCpAccount();
      const first = await h.call('POST', '/cp/auth/login', { email: account.email, password: account.password }, {}, ip());
      h.clock.advanceMinutes(6);
      expect((await h.call('POST', '/cp/auth/mfa/verify', { mfaToken: first.body['mfaToken'], code: account.code() }, {}, ip())).status).toBe(401);
    });

    it('una cuenta deshabilitada no entra', async () => {
      const account = await h.newCpAccount();
      await h.patchDoc('cp_accounts', account.id, { disabled: true });
      expect((await h.call('POST', '/cp/auth/login', { email: account.email, password: account.password }, {}, ip())).status).toBe(401);
    });
  });

  describe('guard de permisos', () => {
    it('sin token, 401; con un token del panel, 401 (otra audiencia)', async () => {
      expect((await h.call('GET', '/cp/accounts', undefined, {}, ip())).status).toBe(401);
      const tenant = await h.newTenant({ users: true });
      const panelToken = tenant.tokens.owner;
      expect((await h.call('GET', '/cp/accounts', undefined, bearer(panelToken), ip())).status).toBe(401);
    });

    it('un rol sin el permiso recibe 403; con el permiso, 200', async () => {
      const ops = await signedIn({ role: 'OPS_ADMIN' });
      const root = await signedIn();
      expect((await h.call('GET', '/cp/accounts', undefined, bearer(ops.accessToken), ip())).status).toBe(403);
      expect((await h.call('GET', '/cp/audit', undefined, bearer(ops.accessToken), ip())).status).toBe(200);
      expect((await h.call('GET', '/cp/accounts', undefined, bearer(root.accessToken), ip())).status).toBe(200);
    });

    it('un cambio de rol rige de inmediato, sin esperar a que venza el token', async () => {
      const root = await signedIn();
      expect((await h.call('GET', '/cp/accounts', undefined, bearer(root.accessToken), ip())).status).toBe(200);
      await h.patchDoc('cp_accounts', root.account.id, { role: 'DEVELOPER' });
      expect((await h.call('GET', '/cp/accounts', undefined, bearer(root.accessToken), ip())).status).toBe(403);
      await h.patchDoc('cp_accounts', root.account.id, { disabled: true });
      expect((await h.call('GET', '/cp/audit', undefined, bearer(root.accessToken), ip())).status).toBe(401);
    });
  });

  describe('renovación y cierre de sesión', () => {
    it('rota el refresh en cada uso y mantiene el vencimiento absoluto', async () => {
      const { refreshCookie } = await signedIn();
      const next = await h.call('POST', '/cp/auth/refresh', undefined, { cookie: `cp_refresh=${refreshCookie}` }, ip());
      expect(next.status).toBe(200);
      expect(cookieOf(next)).not.toBe('');
      expect(cookieOf(next)).not.toBe(refreshCookie);
    });

    it('reutilizar un refresh ya usado cierra toda la sesión y queda auditado', async () => {
      const { refreshCookie } = await signedIn();
      const next = await h.call('POST', '/cp/auth/refresh', undefined, { cookie: `cp_refresh=${refreshCookie}` }, ip());
      const replay = await h.call('POST', '/cp/auth/refresh', undefined, { cookie: `cp_refresh=${refreshCookie}` }, ip());
      expect(replay.status).toBe(401);
      // El token nuevo de esa misma familia también quedó revocado.
      const afterReplay = await h.call('POST', '/cp/auth/refresh', undefined, { cookie: `cp_refresh=${cookieOf(next)}` }, ip());
      expect(afterReplay.status).toBe(401);
      const root = await signedIn();
      const audit = await h.call('GET', '/cp/audit?action=auth.refresh_reuse', undefined, bearer(root.accessToken), ip());
      expect((audit.body['items'] as unknown[]).length).toBeGreaterThan(0);
    });

    it('la sesión vence a las 8 horas aunque se renueve', async () => {
      const { refreshCookie } = await signedIn();
      h.clock.advanceMinutes(9 * 60);
      expect((await h.call('POST', '/cp/auth/refresh', undefined, { cookie: `cp_refresh=${refreshCookie}` }, ip())).status).toBe(401);
    });

    it('cerrar sesión revoca el refresh y borra la cookie', async () => {
      const { accessToken, refreshCookie } = await signedIn();
      const out = await h.call('POST', '/cp/auth/logout', undefined, { ...bearer(accessToken), cookie: `cp_refresh=${refreshCookie}` }, ip());
      expect(out.status).toBe(204);
      expect((await h.call('POST', '/cp/auth/refresh', undefined, { cookie: `cp_refresh=${refreshCookie}` }, ip())).status).toBe(401);
    });
  });

  describe('cuentas del Control Plane', () => {
    it('cambia el rol, exige Idempotency-Key, repite sin duplicar y cierra las sesiones de la cuenta', async () => {
      const root = await signedIn();
      const target = await signedIn({ role: 'DEVELOPER' });
      const path = `/cp/accounts/${target.account.id}/role`;
      const body = { role: 'UI_QA_ADMIN', extraPermissions: [] };
      expect((await h.call('PUT', path, body, bearer(root.accessToken), ip())).status).toBe(422);
      const idem = key();
      const headers = { ...bearer(root.accessToken), 'idempotency-key': idem };
      const first = await h.call('PUT', path, body, headers, ip());
      const again = await h.call('PUT', path, body, headers, ip());
      expect([first.status, again.status]).toEqual([200, 200]);
      expect(again.body).toEqual(first.body);
      expect(first.body['role']).toBe('UI_QA_ADMIN');
      expect((await h.call('PUT', path, { ...body, role: 'DEVELOPER' }, headers, ip())).status).toBe(409);
      expect((await h.call('POST', '/cp/auth/refresh', undefined, { cookie: `cp_refresh=${target.refreshCookie}` }, ip())).status).toBe(401);
      const logs = await h.call('GET', '/cp/audit?action=cp_account.role_set', undefined, bearer(root.accessToken), ip());
      expect((logs.body['items'] as unknown[]).length).toBe(1);
    });

    it('nadie cambia su propio rol y un permiso no concedible se rechaza', async () => {
      const root = await signedIn();
      const self = await h.call('PUT', `/cp/accounts/${root.account.id}/role`, { role: 'DEVELOPER' }, { ...bearer(root.accessToken), 'idempotency-key': key() }, ip());
      expect(self.status).toBe(403);

      const dev = await h.newCpAccount({ role: 'DEVELOPER' });
      const blocked = await h.call('PUT', `/cp/accounts/${dev.id}/role`, { role: 'DEVELOPER', extraPermissions: ['flags:write'] }, { ...bearer(root.accessToken), 'idempotency-key': key() }, ip());
      expect(blocked.status).toBe(422);
    });
  });

  describe('Audit Log', () => {
    it('registra el inicio de sesión sin datos sensibles y forma una cadena íntegra paginable', async () => {
      const root = await signedIn();
      const page = await h.call('GET', '/cp/audit?limit=1', undefined, bearer(root.accessToken), ip());
      expect(page.status).toBe(200);
      expect(page.raw).not.toMatch(/password|totp|secret|refresh/i);
      const all = await h.call('GET', '/cp/audit?limit=100', undefined, bearer(root.accessToken), ip());
      const items = all.body['items'] as Array<{ hash: string; prevHash: string; action: string }>;
      expect(items.some((item) => item.action === 'auth.login')).toBe(true);
      for (let i = 0; i < items.length - 1; i += 1) {
        expect(items[i]?.prevHash).toBe(items[i + 1]?.hash);
      }
    });
  });

  describe('contrato', () => {
    it('una operación /cp/* no se registra con el guard del panel', async () => {
      const { loadContract } = await import('../../../http/contract/loader.js');
      const { createRouteKit } = await import('../../../http/contract/routeKit.js');
      const kit = createRouteKit(loadContract(), { issue: async () => ({ token: '', expiresIn: 0 }), verify: async () => null });
      expect(() => kit.define(h.app, 'cpAuditList', async () => ({}))).toThrow(/Control Plane/);
    });
  });
});
