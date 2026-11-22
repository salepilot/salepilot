import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { DEFAULT_DESIGN_TOKENS, contrastRatio } from '../domain/design.js';

describe('Design Admin del Control Plane (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  const ip = (): string => `10.91.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });
  let keySeq = 0;
  const key = (): string => `design-test-key-${String((keySeq += 1)).padStart(8, '0')}`;
  const REASON = 'Pruebas de diseño con motivo válido';

  const signIn = async (role: CpRole = 'SUPER_ADMIN') => h.cpLogin(await h.newCpAccount({ role }), ip());
  const items = (body: Record<string, unknown>): Array<Record<string, unknown>> =>
    Array.isArray(body['items']) ? body['items'].map((item) => Object(item)) : [];
  const putDraft = (token: string, body: unknown, version: number | null) =>
    h.call('PUT', '/cp/design/draft', body, { ...bearer(token), ...(version === null ? {} : { 'if-match': `"${version}"` }) }, ip());
  const publish = (token: string, note: string, version: number, idem: string = key()) =>
    h.call('POST', '/cp/design/publish', { note }, { ...bearer(token), 'idempotency-key': idem, 'if-match': `"${version}"` }, ip());
  const rollback = (token: string, versionId: string, reason: string = REASON) =>
    h.call('POST', '/cp/design/rollback', { versionId, reason }, { ...bearer(token), 'idempotency-key': key() }, ip());

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  it('los valores por defecto cumplen el contraste AA', () => {
    for (const color of Object.values(DEFAULT_DESIGN_TOKENS.palette)) expect(contrastRatio(color, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('sin sesión 401; sin design:read 403', async () => {
    expect((await h.call('GET', '/cp/design/active', undefined, {}, ip())).status).toBe(401);
    const support = await signIn('SUPPORT_ADMIN');
    expect((await h.call('GET', '/cp/design/active', undefined, bearer(support.accessToken), ip())).status).toBe(403);
  });

  it('sin publicar rige la versión por defecto; sin borrador, 404', async () => {
    const root = await signIn();
    const active = await h.call('GET', '/cp/design/active', undefined, bearer(root.accessToken), ip());
    expect(active.status).toBe(200);
    expect(active.body).toMatchObject({ id: 'default', isDefault: true, active: true });
    expect((await h.call('GET', '/cp/design/draft', undefined, bearer(root.accessToken), ip())).status).toBe(404);
  });

  it('borrador: contraste AA, If-Match, versión; DESIGN_ADMIN edita pero no publica', async () => {
    const designer = await signIn('DESIGN_ADMIN');
    const bad = { ...DEFAULT_DESIGN_TOKENS, palette: { ...DEFAULT_DESIGN_TOKENS.palette, warning: '#facc15' } };
    const rejected = await putDraft(designer.accessToken, bad, 0);
    expect(rejected.status).toBe(422);
    expect(JSON.stringify(rejected.body)).toContain('palette.warning');
    expect((await putDraft(designer.accessToken, DEFAULT_DESIGN_TOKENS, null)).status).toBe(428);
    expect((await putDraft(designer.accessToken, { ...DEFAULT_DESIGN_TOKENS, extra: 'css' }, 0)).status).toBe(422);
    const next = { ...DEFAULT_DESIGN_TOKENS, radius: 'lg', palette: { ...DEFAULT_DESIGN_TOKENS.palette, primary: '#4F46E5' } };
    const saved = await putDraft(designer.accessToken, next, 0);
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ version: 1, baseVersionId: null });
    expect(Object(saved.body['tokens'])['palette']).toMatchObject({ primary: '#4f46e5' });
    expect((await putDraft(designer.accessToken, next, 0)).status).toBe(409);
    expect((await publish(designer.accessToken, 'Nuevo radio', 1)).status).toBe(403);
    expect((await rollback(designer.accessToken, 'default')).status).toBe(403);
  });

  it('publica con nota e idempotencia, deja historial, auditoría y permite rollback con motivo', async () => {
    const root = await signIn();
    const tokens = { ...DEFAULT_DESIGN_TOKENS, radius: 'xl', shadow: 'medium' };
    expect((await putDraft(root.accessToken, tokens, 0)).status).toBe(200);
    expect((await publish(root.accessToken, 'ab', 1)).status).toBe(422);
    expect((await publish(root.accessToken, 'Radio y sombra nuevos', 0)).status).toBe(409);
    const idem = key();
    const first = await publish(root.accessToken, 'Radio y sombra nuevos', 1, idem);
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ active: true, isDefault: false, note: 'Radio y sombra nuevos' });
    const versionId = String(first.body['id']);
    expect((await publish(root.accessToken, 'Radio y sombra nuevos', 1, idem)).body['id']).toBe(versionId);
    // El borrador ya fue reclamado: publicar de nuevo con la misma versión es un conflicto.
    expect((await publish(root.accessToken, 'Otra vez', 1)).status).toBe(409);
    const draft = await h.call('GET', '/cp/design/draft', undefined, bearer(root.accessToken), ip());
    expect(draft.body).toMatchObject({ version: 2, baseVersionId: versionId });

    const active = await h.call('GET', '/cp/design/active', undefined, bearer(root.accessToken), ip());
    expect(active.body['id']).toBe(versionId);
    const versions = await h.call('GET', '/cp/design/versions', undefined, bearer(root.accessToken), ip());
    const list = items(versions.body);
    expect(list[0]?.['id']).toBe(versionId);
    expect(list[list.length - 1]).toMatchObject({ id: 'default', isDefault: true, active: false });

    expect((await rollback(root.accessToken, 'default', 'corto')).status).toBe(422);
    expect((await rollback(root.accessToken, 'dsv_no_existe')).status).toBe(404);
    expect((await rollback(root.accessToken, versionId)).status).toBe(409);
    const back = await rollback(root.accessToken, 'default');
    expect(back.status).toBe(200);
    expect(back.body).toMatchObject({ id: 'default', active: true });
    expect((await h.call('GET', '/cp/design/active', undefined, bearer(root.accessToken), ip())).body['id']).toBe('default');

    const audit = await h.call('GET', '/cp/audit?resourceType=design', undefined, bearer(root.accessToken), ip());
    const actions = items(audit.body).map((entry) => entry['action']);
    expect(actions).toContain('design.publish');
    expect(actions).toContain('design.rollback');
  });
});
