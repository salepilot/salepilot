import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness, type TestCpAccount } from '../../../testing/harness.js';
import { totpCodeAt } from '../domain/totp.js';

/** Alta y recuperación del segundo factor del Control Plane (2026-11-22), por HTTP con el banco de pruebas. */
describe('Control Plane: alta y recuperación de MFA', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  let ipSeq = 0;
  const ip = (): string => `10.88.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });
  const key = (): string => `idem-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  const cookieOf = (response: ApiResult): string => /cp_refresh=([^;]+)/.exec(response.headers['set-cookie'] ?? '')?.[1] ?? '';
  const RECOVERY = /^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/;
  /** Avanza a otro paso TOTP: un código del mismo paso ya usado no se acepta otra vez. */
  const nextStep = (): void => h.clock.advanceMinutes(1);

  const login = (account: TestCpAccount) => h.call('POST', '/cp/auth/login', { email: account.email, password: account.password }, {}, ip());

  /** Cuenta sin TOTP; con `windowHours` abre la ventana de alta como lo haría un reset. */
  const withoutMfa = async (windowHours: number | null, role: 'SUPER_ADMIN' | 'OPS_ADMIN' = 'OPS_ADMIN') => {
    const account = await h.newCpAccount({ role });
    await h.patchDoc('cp_accounts', account.id, {
      totpSecretEnc: null,
      mfaEnrollmentUntil: windowHours === null ? null : new Date(h.clock.now().getTime() + windowHours * 3_600_000),
    });
    return account;
  };

  /** Alta completa: contraseña → inicio → confirmación. */
  const enrolled = async () => {
    const account = await withoutMfa(24);
    const first = await login(account);
    const mfaToken = String(first.body['mfaToken']);
    const start = await h.call('POST', '/cp/auth/mfa/enroll/start', { mfaToken }, {}, ip());
    const secret = String(start.body['secret']);
    const confirm = await h.call('POST', '/cp/auth/mfa/enroll/confirm', { mfaToken, code: totpCodeAt(secret, h.clock.now()) }, {}, ip());
    const recoveryCodes = confirm.body['recoveryCodes'];
    return {
      account,
      secret,
      confirm,
      recoveryCodes: Array.isArray(recoveryCodes) ? recoveryCodes.map(String) : [],
      code: () => totpCodeAt(secret, h.clock.now()) ?? '',
    };
  };

  const auditCount = async (action: string, resourceId: string): Promise<number> => {
    const root = await h.newCpAccount();
    const { accessToken } = await h.cpLogin(root, ip());
    const page = await h.call('GET', `/cp/audit?action=${action}&limit=100`, undefined, bearer(accessToken), ip());
    const items = Array.isArray(page.body['items']) ? page.body['items'] : [];
    return items.filter((item: unknown) => JSON.stringify(item).includes(resourceId)).length;
  };

  describe('ventana de alta', () => {
    it('sin TOTP y sin ventana: el mismo 401 que un correo inexistente (sin enumeración)', async () => {
      const account = await withoutMfa(null);
      const noMfa = await login(account);
      const unknown = await h.call('POST', '/cp/auth/login', { email: 'nadie-mfa@cp.test', password: account.password }, {}, ip());
      expect([noMfa.status, unknown.status]).toEqual([401, 401]);
      expect({ ...noMfa.body, requestId: '' }).toEqual({ ...unknown.body, requestId: '' });
    });

    it('con la ventana vencida el login falla igual', async () => {
      const account = await withoutMfa(1);
      h.clock.advanceMinutes(61);
      const response = await login(account);
      expect(response.status).toBe(401);
      expect(response.body['mfaToken']).toBeUndefined();
    });

    it('una cuenta con TOTP responde mfaStatus verify', async () => {
      const account = await h.newCpAccount();
      const response = await login(account);
      expect(response.status).toBe(200);
      expect(response.body['mfaStatus']).toBe('verify');
    });
  });

  describe('alta completa', () => {
    it('inicio idempotente por reto, confirmación con código, sesión y 10 códigos de recuperación una sola vez', async () => {
      const account = await withoutMfa(24);
      const first = await login(account);
      expect(first.status).toBe(200);
      expect(first.body['mfaStatus']).toBe('enroll');
      const mfaToken = String(first.body['mfaToken']);

      // Un token de alta no sirve para verificar.
      expect((await h.call('POST', '/cp/auth/mfa/verify', { mfaToken, code: '123456' }, {}, ip())).status).toBe(401);

      const start = await h.call('POST', '/cp/auth/mfa/enroll/start', { mfaToken }, {}, ip());
      expect(start.status).toBe(200);
      expect(start.headers['cache-control']).toBe('no-store');
      const secret = String(start.body['secret']);
      expect(secret).toMatch(/^[A-Z2-7]{32}$/);
      expect(String(start.body['otpauthUri'])).toContain('otpauth://totp/SalePilot%20Control:');
      expect(Number(start.body['expiresIn'])).toBeGreaterThan(0);
      const again = await h.call('POST', '/cp/auth/mfa/enroll/start', { mfaToken }, {}, ip());
      expect(again.body['secret']).toBe(secret);

      // El secreto pendiente vive cifrado en el reto, no en la cuenta.
      expect(await h.countDocs('cp_accounts', { _id: account.id, totpSecretEnc: null })).toBe(1);
      expect(await h.countDocs('cp_mfa_challenges', { pendingTotpEnc: secret })).toBe(0);

      expect((await h.call('POST', '/cp/auth/mfa/enroll/confirm', { mfaToken, code: '000000' }, {}, ip())).status).toBe(401);
      const confirm = await h.call('POST', '/cp/auth/mfa/enroll/confirm', { mfaToken, code: totpCodeAt(secret, h.clock.now()) }, {}, ip());
      expect(confirm.status).toBe(200);
      expect(typeof confirm.body['accessToken']).toBe('string');
      expect(cookieOf(confirm)).not.toBe('');
      expect(confirm.body['account']).toMatchObject({ id: account.id, mfaEnabled: true, mfaEnrollmentOpen: false, recoveryCodesRemaining: 10 });
      const codes = confirm.body['recoveryCodes'];
      expect(Array.isArray(codes) && codes.length === 10 && codes.every((code) => RECOVERY.test(String(code)))).toBe(true);
      // Solo hashes en la base.
      const firstCode = Array.isArray(codes) ? String(codes[0]) : '';
      expect(await h.countDocs('cp_accounts', { _id: account.id, recoveryCodeHashes: firstCode })).toBe(0);
      expect(await h.countDocs('cp_accounts', { _id: account.id, mfaEnrollmentUntil: null })).toBe(1);

      // El reto quedó consumido y el siguiente acceso ya pide verificar.
      expect((await h.call('POST', '/cp/auth/mfa/enroll/confirm', { mfaToken, code: totpCodeAt(secret, h.clock.now()) }, {}, ip())).status).toBe(401);
      expect((await login(account)).body['mfaStatus']).toBe('verify');
      expect(await auditCount('auth.mfa_enrolled', account.id)).toBe(1);
    });
  });

  describe('códigos de recuperación', () => {
    it('un código sirve una sola vez (sin distinguir mayúsculas ni guion) y queda auditado', async () => {
      const { account, recoveryCodes } = await enrolled();
      const code = recoveryCodes[0] ?? '';
      const typed = code.replace('-', '').toLowerCase();
      const first = await login(account);
      const used = await h.call('POST', '/cp/auth/mfa/verify', { mfaToken: first.body['mfaToken'], code: typed }, {}, ip());
      expect(used.status).toBe(200);
      expect(used.body['recoveryCodesRemaining']).toBe(9);
      expect(used.body['account']).toMatchObject({ recoveryCodesRemaining: 9 });

      const second = await login(account);
      const reused = await h.call('POST', '/cp/auth/mfa/verify', { mfaToken: second.body['mfaToken'], code }, {}, ip());
      expect(reused.status).toBe(401);
      expect(await auditCount('auth.recovery_code_used', account.id)).toBe(1);
    });

    it('el acceso con TOTP informa los códigos restantes', async () => {
      const { account, code } = await enrolled();
      nextStep();
      const first = await login(account);
      const response = await h.call('POST', '/cp/auth/mfa/verify', { mfaToken: first.body['mfaToken'], code: code() }, {}, ip());
      expect(response.status).toBe(200);
      expect(response.body['recoveryCodesRemaining']).toBe(10);
    });

    it('regenerar exige TOTP e Idempotency-Key, invalida los anteriores y una repetición no vuelve a mostrarlos', async () => {
      const { account, confirm, recoveryCodes, code } = await enrolled();
      const accessToken = String(confirm.body['accessToken']);
      nextStep();
      expect((await h.call('POST', '/cp/auth/recovery-codes', { code: code() }, bearer(accessToken), ip())).status).toBe(422);
      // Un código de recuperación no sirve para regenerar (el contrato solo acepta 6 dígitos).
      const withRecovery = await h.call('POST', '/cp/auth/recovery-codes', { code: recoveryCodes[1] }, { ...bearer(accessToken), 'idempotency-key': key() }, ip());
      expect(withRecovery.status).toBe(422);
      const wrongTotp = await h.call('POST', '/cp/auth/recovery-codes', { code: '000000' }, { ...bearer(accessToken), 'idempotency-key': key() }, ip());
      expect(wrongTotp.status).toBe(422);

      const idem = key();
      const headers = { ...bearer(accessToken), 'idempotency-key': idem };
      const fresh = await h.call('POST', '/cp/auth/recovery-codes', { code: code() }, headers, ip());
      expect(fresh.status).toBe(200);
      const next = fresh.body['recoveryCodes'];
      expect(Array.isArray(next) && next.length === 10).toBe(true);
      const replay = await h.call('POST', '/cp/auth/recovery-codes', { code: code() }, headers, ip());
      expect(replay.status).toBe(409);
      expect(replay.body['code']).toBe('recovery_codes_already_issued');
      expect(replay.raw).not.toContain(Array.isArray(next) ? String(next[0]) : 'x');
      expect(await h.countDocs('cp_idempotency', { body: { $ne: null }, _id: { $regex: idem } })).toBe(0);

      const first = await login(account);
      const old = await h.call('POST', '/cp/auth/mfa/verify', { mfaToken: first.body['mfaToken'], code: recoveryCodes[2] }, {}, ip());
      expect(old.status).toBe(401);
      expect(await auditCount('auth.recovery_codes_regenerated', account.id)).toBe(1);
    });
  });

  describe('reset de MFA por SUPER_ADMIN', () => {
    it('quita el factor, cierra sesiones y tokens vigentes, abre la ventana, audita el motivo y es idempotente', async () => {
      const root = await h.newCpAccount();
      const rootSession = await h.cpLogin(root, ip());
      const target = await h.newCpAccount({ role: 'OPS_ADMIN' });
      const targetSession = await h.cpLogin(target, ip());
      const path = `/cp/accounts/${target.id}/mfa/reset`;
      const body = { reason: 'Perdió el teléfono; verificado por videollamada.' };
      expect((await h.call('POST', path, body, bearer(rootSession.accessToken), ip())).status).toBe(422);

      const headers = { ...bearer(rootSession.accessToken), 'idempotency-key': key() };
      const reset = await h.call('POST', path, body, headers, ip());
      expect(reset.status).toBe(200);
      expect(reset.body).toMatchObject({ id: target.id, mfaEnabled: false, mfaEnrollmentOpen: true, recoveryCodesRemaining: 0 });
      const again = await h.call('POST', path, body, headers, ip());
      expect(again.body).toEqual(reset.body);

      expect((await h.call('POST', '/cp/auth/refresh', undefined, { cookie: `cp_refresh=${targetSession.refreshCookie}` }, ip())).status).toBe(401);
      expect((await h.call('GET', '/cp/auth/me', undefined, bearer(targetSession.accessToken), ip())).status).toBe(401);
      expect((await login(target)).body['mfaStatus']).toBe('enroll');

      const logs = await h.call('GET', '/cp/audit?action=account.mfa_reset&limit=100', undefined, bearer(rootSession.accessToken), ip());
      const items = Array.isArray(logs.body['items']) ? logs.body['items'] : [];
      const mine = items.filter((item: unknown) => JSON.stringify(item).includes(target.id));
      expect(mine).toHaveLength(1);
      expect(JSON.stringify(mine[0])).toContain(body.reason);

      const list = await h.call('GET', '/cp/accounts', undefined, bearer(rootSession.accessToken), ip());
      const listed = Array.isArray(list.body['items']) ? list.body['items'] : [];
      expect(listed.find((item: unknown) => JSON.stringify(item).includes(target.id))).toMatchObject({ mfaEnrollmentOpen: true });
    });

    it('un rol sin permiso recibe 403; sobre la propia cuenta, 403; una cuenta inexistente, 404; motivo corto, 422', async () => {
      const ops = await h.newCpAccount({ role: 'OPS_ADMIN' });
      const opsSession = await h.cpLogin(ops, ip());
      const root = await h.newCpAccount();
      const rootSession = await h.cpLogin(root, ip());
      const reason = { reason: 'Motivo suficiente para el reset.' };
      const asOps = await h.call('POST', `/cp/accounts/${root.id}/mfa/reset`, reason, { ...bearer(opsSession.accessToken), 'idempotency-key': key() }, ip());
      expect(asOps.status).toBe(403);
      const self = await h.call('POST', `/cp/accounts/${root.id}/mfa/reset`, reason, { ...bearer(rootSession.accessToken), 'idempotency-key': key() }, ip());
      expect(self.status).toBe(403);
      const missing = await h.call('POST', '/cp/accounts/cpa_no_existe/mfa/reset', reason, { ...bearer(rootSession.accessToken), 'idempotency-key': key() }, ip());
      expect(missing.status).toBe(404);
      const short = await h.call('POST', `/cp/accounts/${ops.id}/mfa/reset`, { reason: 'corto' }, { ...bearer(rootSession.accessToken), 'idempotency-key': key() }, ip());
      expect(short.status).toBe(422);
      expect(await h.countDocs('cp_accounts', { _id: root.id, totpSecretEnc: null })).toBe(0);
    });
  });
});
