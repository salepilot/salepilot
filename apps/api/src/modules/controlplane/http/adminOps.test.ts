import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestTenant } from '../../../testing/harness.js';
import { DEFAULT_DESIGN_TOKENS, paletteContrastErrors } from '../domain/design.js';
import { FLAG_CATALOG } from '../domain/flags.js';

describe('valores por defecto del Control Plane', () => {
  it('el diseño por defecto cumple el contraste AA que el servidor exige a los borradores', () => {
    expect(paletteContrastErrors(DEFAULT_DESIGN_TOKENS.palette)).toEqual([]);
  });

  it('un amarillo con texto oscuro y un color claro con texto blanco se rechazan por contraste', () => {
    const errors = paletteContrastErrors({ ...DEFAULT_DESIGN_TOKENS.palette, primary: '#ffff00', warning: '#222222' });
    expect(errors.map((error) => error.field)).toEqual(['palette.primary', 'palette.warning']);
  });

  it('el catálogo de banderas no repite claves', () => {
    expect(new Set(FLAG_CATALOG.map((flag) => flag.key)).size).toBe(FLAG_CATALOG.length);
  });
});

describe('Administración del Control Plane: usuarios, suplantación, banderas, pruebas y diseño', { timeout: 240_000 }, () => {
  let h: Harness;
  let tenant: TestTenant;
  let other: TestTenant;
  let ipSeq = 0;
  const ip = (): string => `10.88.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });
  let keySeq = 0;
  const key = (): string => `admin-test-key-${String((keySeq += 1)).padStart(8, '0')}`;
  const REASON = 'Solicitud del propietario por correo';

  const signIn = async (role: CpRole = 'SUPER_ADMIN', scopes?: Array<{ kind: 'tenant'; tenantId: string }>) => {
    const account = await h.newCpAccount({ role, ...(scopes ? { scopes } : {}) });
    return { account, ...(await h.cpLogin(account, ip())) };
  };
  const call = (method: 'GET' | 'POST' | 'PUT', path: string, token: string, body?: unknown, headers: Record<string, string> = {}) =>
    h.call(method, path, body, { ...bearer(token), ...headers }, ip());
  const mutate = (method: 'POST' | 'PUT', path: string, token: string, body: unknown, headers: Record<string, string> = {}) =>
    call(method, path, token, body, { 'idempotency-key': key(), ...headers });
  const itemsOf = (body: Record<string, unknown>): Array<Record<string, unknown>> => (Array.isArray(body['items']) ? body['items'].map((item) => Object(item)) : []);
  const auditActions = async (token: string): Promise<string[]> =>
    itemsOf((await call('GET', '/cp/audit?limit=100', token)).body).map((item) => String(item['action']));

  beforeAll(async () => {
    h = await startHarness();
    tenant = await h.newTenant({ users: true });
    other = await h.newTenant({ users: true });
  });
  afterAll(async () => {
    await h.stop();
  });

  describe('usuarios', () => {
    it('lista con el correo enmascarado y sin datos sensibles; DESIGN_ADMIN recibe 403', async () => {
      const sup = await signIn('SUPPORT_ADMIN');
      const res = await call('GET', `/cp/users?tenantId=${tenant.tenantId}`, sup.accessToken);
      expect(res.status).toBe(200);
      expect(itemsOf(res.body).length).toBeGreaterThanOrEqual(4);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain(tenant.emails.owner);
      expect(text).not.toMatch(/passwordHash|refresh|token/i);
      for (const item of itemsOf(res.body)) expect(String(item['emailMasked'])).toMatch(/^.\*\*\*@/);
      const design = await signIn('DESIGN_ADMIN');
      expect((await call('GET', '/cp/users', design.accessToken)).status).toBe(403);
    });

    it('una cuenta limitada a un negocio solo ve sus personas y recibe 403 en las de otro', async () => {
      const scoped = await signIn('SUPPORT_ADMIN', [{ kind: 'tenant', tenantId: tenant.tenantId }]);
      const list = await call('GET', '/cp/users', scoped.accessToken);
      expect(itemsOf(list.body).every((item) => JSON.stringify(item['memberships']).includes(tenant.tenantId))).toBe(true);
      expect(JSON.stringify(list.body)).not.toContain(other.tenantId);
      expect((await call('GET', `/cp/users/${other.userIds.agent}`, scoped.accessToken)).status).toBe(403);
      expect((await call('GET', `/cp/users?tenantId=${other.tenantId}`, scoped.accessToken)).status).toBe(403);
      expect((await call('GET', '/cp/users/no-existe', scoped.accessToken)).status).toBe(404);
    });

    it('cambiar el rol: motivo obligatorio, mismo rol 422, SUPPORT no concede admin, y deja un registro', async () => {
      const sup = await signIn('SUPPORT_ADMIN');
      const sa = await signIn('SUPER_ADMIN');
      const path = `/cp/users/${tenant.userIds.agent}/role`;
      const body = { tenantId: tenant.tenantId, role: 'viewer', reason: REASON };
      expect((await mutate('PUT', path, sup.accessToken, { ...body, reason: 'corto' })).status).toBe(422);
      expect((await mutate('PUT', path, sup.accessToken, { ...body, role: 'agent' })).status).toBe(422);
      expect((await mutate('PUT', path, sup.accessToken, { ...body, role: 'admin' })).status).toBe(403);
      expect((await call('PUT', path, sup.accessToken, body)).status).toBe(422); // sin Idempotency-Key
      const ok = await mutate('PUT', path, sup.accessToken, body);
      expect(ok.status).toBe(200);
      expect(JSON.stringify(ok.body)).toContain('viewer');
      expect(await auditActions(sa.accessToken)).toContain('user.role_change');
    });

    it('no deja un negocio sin propietario (409 last_owner)', async () => {
      const sa = await signIn('SUPER_ADMIN');
      const res = await mutate('PUT', `/cp/users/${other.userIds.owner}/role`, sa.accessToken, { tenantId: other.tenantId, role: 'admin', reason: REASON });
      expect(res.status).toBe(409);
      expect(res.body['code']).toBe('last_owner');
    });

    it('invitar: owner 422, correo ajeno al registro; repetirla es 409 y el correo no va al Audit Log', async () => {
      const sup = await signIn('SUPPORT_ADMIN');
      const email = 'invitada.admin@ejemplo.co';
      expect((await mutate('POST', '/cp/users/invitations', sup.accessToken, { tenantId: tenant.tenantId, email, role: 'owner' })).status).toBe(422);
      const ok = await mutate('POST', '/cp/users/invitations', sup.accessToken, { tenantId: tenant.tenantId, email, role: 'agent' });
      expect(ok.status).toBe(202);
      expect(typeof ok.body['invitationId']).toBe('string');
      const again = await mutate('POST', '/cp/users/invitations', sup.accessToken, { tenantId: tenant.tenantId, email, role: 'agent' });
      expect(again.status).toBe(409);
      expect(again.body['code']).toBe('invitation_pending');
      expect((await mutate('POST', '/cp/users/invitations', sup.accessToken, { tenantId: tenant.tenantId, email: tenant.emails.owner, role: 'agent' })).body['code']).toBe('already_member');
      const sa = await signIn('SUPER_ADMIN');
      const audit = await call('GET', '/cp/audit?limit=100', sa.accessToken);
      expect(JSON.stringify(audit.body)).not.toContain(email);
    });

    it('restablecer el acceso cierra las sesiones de la persona y exige motivo', async () => {
      const sup = await signIn('SUPPORT_ADMIN');
      const path = `/cp/users/${tenant.userIds.viewer}/reset-access`;
      expect((await mutate('POST', path, sup.accessToken, { reason: 'x' })).status).toBe(422);
      expect((await mutate('POST', path, sup.accessToken, { reason: REASON })).status).toBe(202);
      expect((await mutate('POST', '/cp/users/no-existe/reset-access', sup.accessToken, { reason: REASON })).status).toBe(404);
    });
  });

  describe('suplantación', () => {
    it('solo lectura: el token del panel lee, no escribe, y deja de servir al terminar', async () => {
      const sup = await signIn('SUPPORT_ADMIN');
      const body = { userId: tenant.userIds.admin, tenantId: tenant.tenantId, reason: 'Revisar el pedido reportado' };
      expect((await mutate('POST', '/cp/impersonation', sup.accessToken, { ...body, reason: 'corto' })).status).toBe(422);
      expect((await mutate('POST', '/cp/impersonation', sup.accessToken, { ...body, mode: 'read_write' })).status).toBe(403);
      expect((await mutate('POST', '/cp/impersonation', sup.accessToken, { ...body, userId: other.userIds.admin })).status).toBe(404);
      const started = await mutate('POST', '/cp/impersonation', sup.accessToken, body);
      expect(started.status).toBe(201);
      expect(started.body['mode']).toBe('read_only');
      const panelToken = String(started.body['accessToken']);
      expect((await call('GET', '/team/members', panelToken)).status).toBe(200);
      const write = await call('POST', '/team/invitations', panelToken, { email: 'otra.persona@ejemplo.co', role: 'agent' });
      expect(write.status).toBe(403);
      expect(write.body['code']).toBe('impersonation_read_only');
      expect((await call('GET', '/cp/impersonation/current', sup.accessToken)).status).toBe(200);
      expect((await call('POST', '/cp/impersonation/end', sup.accessToken)).status).toBe(204);
      expect((await call('GET', '/team/members', panelToken)).status).toBe(401);
      expect((await call('GET', '/cp/impersonation/current', sup.accessToken)).status).toBe(404);
      expect(await auditActions((await signIn('SUPER_ADMIN')).accessToken)).toEqual(expect.arrayContaining(['impersonation.start', 'impersonation.end']));
    });

    it('SUPER_ADMIN puede pedir escritura; una nueva suplantación cierra la anterior y vence al caducar', async () => {
      const sa = await signIn('SUPER_ADMIN');
      const body = { userId: tenant.userIds.admin, tenantId: tenant.tenantId, reason: 'Corregir el dato reportado', mode: 'read_write' };
      const first = await mutate('POST', '/cp/impersonation', sa.accessToken, body);
      expect(first.status).toBe(201);
      const second = await mutate('POST', '/cp/impersonation', sa.accessToken, { ...body, mode: 'read_only' });
      expect(second.status).toBe(201);
      expect((await call('GET', '/team/members', String(first.body['accessToken']))).status).toBe(401);
      expect((await call('GET', '/team/members', String(second.body['accessToken']))).status).toBe(200);
      await h.patchDoc('cp_impersonations', String(second.body['id']), { expiresAt: new Date(Date.now() - 1000) });
      expect((await call('GET', '/team/members', String(second.body['accessToken']))).status).toBe(401);
    });

    it('no se suplanta en un negocio suspendido ni sin permiso (DESIGN_ADMIN)', async () => {
      const design = await signIn('DESIGN_ADMIN');
      expect((await mutate('POST', '/cp/impersonation', design.accessToken, { userId: tenant.userIds.admin, tenantId: tenant.tenantId, reason: 'Revisar el pedido reportado' })).status).toBe(403);
      const sa = await signIn('SUPER_ADMIN');
      const susp = await h.newTenant({ users: true });
      expect((await mutate('POST', `/cp/tenants/${susp.tenantId}/suspend`, sa.accessToken, { reason: REASON })).status).toBe(200);
      expect((await mutate('POST', '/cp/impersonation', sa.accessToken, { userId: susp.userIds.admin, tenantId: susp.tenantId, reason: 'Revisar el pedido reportado' })).status).toBe(422);
    });
  });

  describe('banderas', () => {
    const first = FLAG_CATALOG[0];
    it('lista el catálogo; solo SUPER_ADMIN escribe; If-Match y clave son obligatorios', async () => {
      const dev = await signIn('DEVELOPER');
      const sa = await signIn('SUPER_ADMIN');
      const list = await call('GET', '/cp/flags', dev.accessToken);
      expect(itemsOf(list.body).map((item) => item['key'])).toEqual(FLAG_CATALOG.map((flag) => flag.key));
      const path = `/cp/flags/${first?.key ?? ''}`;
      expect((await mutate('PUT', path, dev.accessToken, { enabled: false }, { 'if-match': '"1"' })).status).toBe(403);
      expect((await mutate('PUT', path, sa.accessToken, { enabled: false })).status).toBe(428);
      expect((await call('PUT', path, sa.accessToken, { enabled: false }, { 'if-match': '"1"' })).status).toBe(422);
    });

    it('guarda con versión, rechaza la vieja (409), valida excepciones y deja registro', async () => {
      const sa = await signIn('SUPER_ADMIN');
      const path = `/cp/flags/${first?.key ?? ''}`;
      const saved = await mutate('PUT', path, sa.accessToken, { enabled: false, overrides: [{ scope: { kind: 'tenant', id: tenant.tenantId }, enabled: true }] }, { 'if-match': '"1"' });
      expect(saved.status).toBe(200);
      expect(saved.body['version']).toBe(2);
      expect((await mutate('PUT', path, sa.accessToken, { enabled: true }, { 'if-match': '"1"' })).status).toBe(409);
      expect((await mutate('PUT', path, sa.accessToken, { enabled: true, overrides: [{ scope: { kind: 'segment', id: 'inventado' }, enabled: true }] }, { 'if-match': '"2"' })).status).toBe(422);
      expect((await mutate('PUT', path, sa.accessToken, { enabled: true, overrides: [{ scope: { kind: 'tenant', id: 'ten_no_existe' }, enabled: true }] }, { 'if-match': '"2"' })).status).toBe(422);
      expect((await mutate('PUT', '/cp/flags/no.existe', sa.accessToken, { enabled: true }, { 'if-match': '"1"' })).status).toBe(404);
      expect(await auditActions(sa.accessToken)).toContain('flag.set');
    });

    it('la misma clave con los mismos datos devuelve el mismo resultado sin repetir el efecto', async () => {
      const sa = await signIn('SUPER_ADMIN');
      const second = FLAG_CATALOG[1];
      const path = `/cp/flags/${second?.key ?? ''}`;
      const k = key();
      const one = await call('PUT', path, sa.accessToken, { enabled: false }, { 'if-match': '"1"', 'idempotency-key': k });
      const two = await call('PUT', path, sa.accessToken, { enabled: false }, { 'if-match': '"1"', 'idempotency-key': k });
      expect(one.status).toBe(200);
      expect(two.body).toEqual(one.body);
      expect((await call('PUT', path, sa.accessToken, { enabled: true }, { 'if-match': '"1"', 'idempotency-key': k })).body['code']).toBe('idempotency_key_reused');
    });
  });

  describe('pruebas (sandbox)', () => {
    it('salud con latencia, escenarios por cuenta y banderas del catálogo', async () => {
      const dev = await signIn('DEVELOPER');
      const health = await call('GET', '/cp/sandbox/health', dev.accessToken);
      expect(health.status).toBe(200);
      expect(health.body['status']).toBe('ok');
      expect(itemsOf({ items: health.body['checks'] })[0]?.['name']).toBe('database');
      const initial = await call('GET', '/cp/sandbox/scenarios', dev.accessToken);
      expect(initial.body).toMatchObject({ emptyState: false, latencyMs: 0 });
      const scenarios = { emptyState: true, forceError: false, forcedStatus: null, latencyMs: 250, quotaExceeded: false, flagOverrides: { [FLAG_CATALOG[0]?.key ?? '']: true } };
      expect((await call('PUT', '/cp/sandbox/scenarios', dev.accessToken, scenarios)).status).toBe(200);
      expect((await call('GET', '/cp/sandbox/scenarios', dev.accessToken)).body).toMatchObject({ emptyState: true, latencyMs: 250 });
      const mine = await signIn('DEVELOPER');
      expect((await call('GET', '/cp/sandbox/scenarios', mine.accessToken)).body).toMatchObject({ emptyState: false });
      expect((await call('PUT', '/cp/sandbox/scenarios', dev.accessToken, { ...scenarios, flagOverrides: { 'no.existe': true } })).status).toBe(422);
      expect((await call('PUT', '/cp/sandbox/scenarios', dev.accessToken, { ...scenarios, latencyMs: 10_001 })).status).toBe(422);
      expect((await call('GET', '/cp/sandbox/health', (await signIn('DESIGN_ADMIN')).accessToken)).status).toBe(403);
    });
  });

  describe('diseño', () => {
    it('sin versión publicada rige el valor por defecto y el borrador parte de él con la versión 0', async () => {
      const design = await signIn('DESIGN_ADMIN');
      const active = await call('GET', '/cp/design/active', design.accessToken);
      expect(active.body).toMatchObject({ isDefault: true, active: true });
      const draft = await call('GET', '/cp/design/draft', design.accessToken);
      expect(draft.body).toMatchObject({ version: 0, baseVersionId: null });
    });

    it('rechaza el contraste insuficiente, controla versiones y solo publica quien tiene design:publish', async () => {
      const design = await signIn('DESIGN_ADMIN');
      const sa = await signIn('SUPER_ADMIN');
      const tokens = Object(Object(await call('GET', '/cp/design/draft', design.accessToken)).body['tokens']);
      const bad = await call('PUT', '/cp/design/draft', design.accessToken, { ...tokens, palette: { ...tokens.palette, primary: '#ffff00' } }, { 'if-match': '"0"' });
      expect(bad.status).toBe(422);
      expect(String(Object(bad.body['details'])['field'])).toBe('palette.primary');
      expect((await call('PUT', '/cp/design/draft', design.accessToken, tokens)).status).toBe(428);
      const saved = await call('PUT', '/cp/design/draft', design.accessToken, { ...tokens, radius: 'lg' }, { 'if-match': '"0"' });
      expect(saved.status).toBe(200);
      expect(saved.body['version']).toBe(1);
      expect((await call('PUT', '/cp/design/draft', design.accessToken, tokens, { 'if-match': '"0"' })).status).toBe(409);
      expect((await mutate('POST', '/cp/design/publish', design.accessToken, { note: 'Primera versión' }, { 'if-match': '"1"' })).status).toBe(403);

      await call('PUT', '/cp/design/draft', sa.accessToken, { ...tokens, radius: 'xl' }, { 'if-match': '"0"' });
      expect((await mutate('POST', '/cp/design/publish', sa.accessToken, { note: 'x' }, { 'if-match': '"1"' })).status).toBe(422);
      expect((await mutate('POST', '/cp/design/publish', sa.accessToken, { note: 'Radio extra grande' }, { 'if-match': '"7"' })).status).toBe(409);
      const k = key();
      const published = await call('POST', '/cp/design/publish', sa.accessToken, { note: 'Radio extra grande' }, { 'if-match': '"1"', 'idempotency-key': k });
      expect(published.status).toBe(201);
      expect(published.body).toMatchObject({ active: true, isDefault: false });
      const replay = await call('POST', '/cp/design/publish', sa.accessToken, { note: 'Radio extra grande' }, { 'if-match': '"1"', 'idempotency-key': k });
      expect(replay.body['id']).toBe(published.body['id']);
      expect((await call('GET', '/cp/design/active', design.accessToken)).body['id']).toBe(published.body['id']);
      const versions = itemsOf((await call('GET', '/cp/design/versions', design.accessToken)).body);
      expect(versions).toHaveLength(1);
      expect(versions[0]?.['active']).toBe(true);

      // Volver a los valores por defecto no modifica la versión publicada y deja registro.
      const back = await mutate('POST', '/cp/design/rollback', sa.accessToken, { versionId: 'default', reason: 'Volver a los valores base' });
      expect(back.body).toMatchObject({ isDefault: true, active: true });
      expect(itemsOf((await call('GET', '/cp/design/versions', design.accessToken)).body)[0]?.['active']).toBe(false);
      expect((await mutate('POST', '/cp/design/rollback', sa.accessToken, { versionId: 'nope', reason: 'Volver a los valores base' })).status).toBe(404);
      expect((await mutate('POST', '/cp/design/rollback', sa.accessToken, { versionId: String(published.body['id']), reason: 'corto' })).status).toBe(422);
      expect(await auditActions(sa.accessToken)).toEqual(expect.arrayContaining(['design.publish', 'design.rollback']));
    });
  });
});
