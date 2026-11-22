import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { DEFAULT_CATALOG, defaultCatalogConfig, catalogIssues, buildCatalog } from '../../plans/domain/catalog.js';
import { describeCatalogChange } from '../../plans/domain/catalogChange.js';

describe('dominio del catálogo de planes', () => {
  it('los valores por defecto reproducen los precios decididos (§7)', () => {
    const { plan_pro: pro, plan_business: business, plan_free: free } = DEFAULT_CATALOG.plans;
    expect([pro.launchPriceCopMonth, pro.regularPriceCopMonth]).toEqual([91_000, 136_500]);
    expect([business.launchPriceCopMonth, business.regularPriceCopMonth]).toEqual([260_000, 390_000]);
    expect([free.launchPriceCopMonth, free.regularPriceCopMonth]).toEqual([0, 0]);
    expect(free.trialDays).toBe(3);
  });

  it('valida rangos, decimales de los multiplicadores y que el plan Gratuito no tenga costo', () => {
    expect(catalogIssues(defaultCatalogConfig())).toEqual([]);
    const bad = defaultCatalogConfig();
    bad.commercial.launchMultiplier = 1.234;
    bad.commercial.trialDays = 31;
    bad.plans.plan_pro.limits.seats = -1;
    bad.plans.plan_free.costCopMonth = 10;
    const fields = catalogIssues(bad).map((issue) => issue.field);
    expect(fields).toEqual(
      expect.arrayContaining(['commercial.launchMultiplier', 'commercial.trialDays', 'plan_pro.limits.seats', 'plan_free.costCopMonth']),
    );
  });

  it('el precio sigue la regla costo × multiplicadores y la prueba usa las funciones de Pro', () => {
    const config = defaultCatalogConfig();
    config.commercial.launchMultiplier = 1.4;
    config.plans.plan_pro.features['bookings.deposits'] = false;
    const catalog = buildCatalog(config);
    expect(catalog.plans.plan_pro.launchPriceCopMonth).toBe(98_000);
    expect(catalog.plans.plan_pro.regularPriceCopMonth).toBe(147_000);
    expect(catalog.trialFeatures['bookings.deposits']).toBe(false);
  });

  it('el resumen de auditoría lista solo lo que cambió', () => {
    const before = defaultCatalogConfig();
    const after = defaultCatalogConfig();
    after.plans.plan_pro.limits.seats = 12;
    after.plans.plan_pro.features.bookings = false;
    expect(describeCatalogChange('plan_pro', before, after)).toBe('plan_pro: seats 10 → 12; bookings desactivada');
  });
});

describe('Planes y límites del Control Plane (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  const ip = (): string => `10.88.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });
  let keySeq = 0;
  const key = (): string => `plans-test-key-${String((keySeq += 1)).padStart(8, '0')}`;
  const REASON = 'Ajuste de cupos tras medir el consumo real';

  const signIn = async (role: CpRole = 'SUPER_ADMIN') => {
    const account = await h.newCpAccount({ role });
    return h.cpLogin(account, ip());
  };
  const list = (token: string) => h.call('GET', '/cp/plans', undefined, bearer(token), ip());
  const put = (token: string, planId: string, body: unknown, version: number | null, idempotencyKey: string = key()) =>
    h.call(
      'PUT',
      `/cp/plans/${planId}`,
      body,
      { ...bearer(token), 'idempotency-key': idempotencyKey, ...(version === null ? {} : { 'if-match': `"${version}"` }) },
      ip(),
    );

  /** Cuerpo de edición a partir del plan vigente, con cambios. */
  const bodyFrom = (plan: Record<string, unknown>, patch: Record<string, unknown> = {}): Record<string, unknown> => ({
    costCopMonth: plan['costCopMonth'],
    limits: plan['limits'],
    features: plan['features'],
    reason: REASON,
    ...patch,
  });
  const planOf = (body: Record<string, unknown>, id: string): Record<string, unknown> => {
    const items: unknown[] = Array.isArray(body['items']) ? body['items'] : [];
    return Object(items.find((item) => Object(item)['id'] === id));
  };

  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  it('sin sesión, 401; sin permiso, 403', async () => {
    expect((await h.call('GET', '/cp/plans', undefined, {}, ip())).status).toBe(401);
    const design = await signIn('DESIGN_ADMIN');
    expect((await list(design.accessToken)).status).toBe(403);
  });

  it('OPS_ADMIN lee pero no escribe (plans:write es solo de SUPER_ADMIN)', async () => {
    const ops = await signIn('OPS_ADMIN');
    const res = await list(ops.accessToken);
    expect(res.status).toBe(200);
    const pro = planOf(res.body, 'plan_pro');
    expect((await put(ops.accessToken, 'plan_pro', bodyFrom(pro), 0)).status).toBe(403);
  });

  it('GET devuelve los valores por defecto con precios resultantes y versión 0', async () => {
    const root = await signIn();
    const res = await list(root.accessToken);
    expect(res.status).toBe(200);
    expect(res.body['version']).toBe(0);
    expect(res.body['commercial']).toMatchObject({ launchMultiplier: 1.3, regularMultiplier: 1.5, launchMonths: 3, trialDays: 3 });
    expect(planOf(res.body, 'plan_pro')).toMatchObject({ launchPriceCopMonth: 91_000, regularPriceCopMonth: 136_500, priceCopYear: 1_201_200 });
  });

  it('un cambio válido sube la versión, deja registro y lo ve el contrato público de planes', async () => {
    const root = await signIn();
    const before = await list(root.accessToken);
    const pro = planOf(before.body, 'plan_pro');
    const limits = { ...Object(pro['limits']), seats: 12 };
    const res = await put(root.accessToken, 'plan_pro', bodyFrom(pro, { limits, costCopMonth: 80_000 }), Number(before.body['version']));
    expect(res.status).toBe(200);
    expect(res.body['version']).toBe(1);
    expect(res.body['updatedByRole']).toBe('SUPER_ADMIN');
    expect(planOf(res.body, 'plan_pro')).toMatchObject({ launchPriceCopMonth: 104_000, regularPriceCopMonth: 156_000 });

    const audit = await h.call('GET', '/cp/audit?action=plans.update', undefined, bearer(root.accessToken), ip());
    const items: unknown[] = Array.isArray(audit.body['items']) ? audit.body['items'] : [];
    expect(items).toHaveLength(1);
    expect(Object(items[0])).toMatchObject({ action: 'plans.update', reason: REASON, resource: { type: 'plan', id: 'plan_pro' } });
    expect(String(Object(items[0])['summary'])).toContain('seats 10 → 12');

    const tenant = await h.newTenant();
    const publicPlans = await h.api(tenant, 'owner', 'GET', '/billing/plans');
    expect(planOf(publicPlans.body, 'plan_pro')).toMatchObject({ priceCopMonth: 104_000, limits: { seats: 12 } });
    const entitlements = await h.api(tenant, 'owner', 'GET', '/billing/entitlements');
    expect(entitlements.status).toBe(200);
  });

  it('sin If-Match, 428; con versión vieja, 409; con rango inválido, 422; sin motivo válido, 422', async () => {
    const root = await signIn();
    const current = await list(root.accessToken);
    const pro = planOf(current.body, 'plan_pro');
    const version = Number(current.body['version']);
    expect((await put(root.accessToken, 'plan_pro', bodyFrom(pro), null)).status).toBe(428);
    expect((await put(root.accessToken, 'plan_pro', bodyFrom(pro), version - 1)).status).toBe(409);
    const tooMany = { ...Object(pro['limits']), seats: 99_999_999_999 };
    expect((await put(root.accessToken, 'plan_pro', bodyFrom(pro, { limits: tooMany }), version)).status).toBe(422);
    expect((await put(root.accessToken, 'plan_pro', bodyFrom(pro, { reason: 'corto' }), version)).status).toBe(422);
    const freeWithCost = planOf(current.body, 'plan_free');
    expect((await put(root.accessToken, 'plan_free', bodyFrom(freeWithCost, { costCopMonth: 5_000 }), version)).status).toBe(422);
    expect((await list(root.accessToken)).body['version']).toBe(version);
  });

  it('repetir la misma clave no repite el efecto', async () => {
    const root = await signIn();
    const current = await list(root.accessToken);
    const business = planOf(current.body, 'plan_business');
    const version = Number(current.body['version']);
    const limits = { ...Object(business['limits']), channels: 25 };
    const sameKey = key();
    const first = await put(root.accessToken, 'plan_business', bodyFrom(business, { limits }), version, sameKey);
    const second = await put(root.accessToken, 'plan_business', bodyFrom(business, { limits }), version, sameKey);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body['version']).toBe(version + 1);
    expect((await list(root.accessToken)).body['version']).toBe(version + 1);
  });
});
