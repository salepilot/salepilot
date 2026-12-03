import type { CpRole } from '@salepilot/auth-rbac';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { isSafeLink, lifecycleOf, pricingProblems } from '../domain/commercial.js';

describe('reglas comerciales (dominio)', () => {
  it('solo acepta enlaces https o rutas internas', () => {
    for (const ok of ['https://salepilot.co/precios', '/#precios', '/planes?x=1']) expect(isSafeLink(ok)).toBe(true);
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//malo.example', 'http://inseguro.co', 'https://u:p@x.co', '/\\malo']) expect(isSafeLink(bad)).toBe(false);
  });

  it('el estado sale del reloj del servidor y un aviso sin fin no termina', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    const base = { active: true, startsAt: new Date('2026-12-01T00:00:00Z'), endsAt: new Date('2026-12-02T00:00:00Z') };
    expect(lifecycleOf(base, now)).toBe('running');
    expect(lifecycleOf({ ...base, startsAt: new Date('2026-12-05T00:00:00Z') }, now)).toBe('scheduled');
    expect(lifecycleOf({ ...base, endsAt: new Date('2026-12-01T12:00:00Z') }, now)).toBe('ended');
    expect(lifecycleOf({ ...base, active: false }, now)).toBe('inactive');
    expect(lifecycleOf({ ...base, endsAt: null }, new Date('2030-01-01T00:00:00Z'))).toBe('running');
  });

  it('frena un precio 5 veces mayor al vigente y un lanzamiento por encima del regular', () => {
    const current = { plans: { plan_pro: { launchPriceCopMonth: 91_000, regularPriceCopMonth: 136_500 }, plan_business: { launchPriceCopMonth: 260_000, regularPriceCopMonth: 390_000 } }, launchMonths: 3, annualDiscountPercent: 20 };
    expect(pricingProblems(current, current)).toEqual([]);
    const typo = { ...current, plans: { ...current.plans, plan_pro: { launchPriceCopMonth: 910_000, regularPriceCopMonth: 1_365_000 } } };
    expect(pricingProblems(typo, current).map((problem) => problem.field)).toEqual(['plans.plan_pro.launchPriceCopMonth', 'plans.plan_pro.regularPriceCopMonth']);
    const inverted = { ...current, plans: { ...current.plans, plan_pro: { launchPriceCopMonth: 150_000, regularPriceCopMonth: 140_000 } } };
    expect(pricingProblems(inverted, current).map((problem) => problem.field)).toContain('plans.plan_pro.launchPriceCopMonth');
  });
});

describe('Precios, promociones y avisos (API completa, Mongo en memoria)', { timeout: 240_000 }, () => {
  let h: Harness;
  let ipSeq = 0;
  const ip = (): string => `10.99.${Math.floor(ipSeq / 250)}.${(ipSeq += 1) % 250}`;
  let keySeq = 0;
  const key = (): string => `commercial-key-${String((keySeq += 1)).padStart(8, '0')}`;
  const signIn = async (role: CpRole) => {
    const account = await h.newCpAccount({ role });
    return (await h.cpLogin(account, ip())).accessToken;
  };
  const send = (method: 'GET' | 'POST' | 'PUT', path: string, token: string | null, body?: unknown, headers: Record<string, string> = {}) =>
    h.call(method, path, body, { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, ip());
  const mutate = (method: 'POST' | 'PUT', path: string, token: string, body: unknown, headers: Record<string, string> = {}) => send(method, path, token, body, { 'idempotency-key': key(), ...headers });
  const pricing = (proLaunch: number, proRegular: number, reason = 'Ajuste acordado con negocio') => ({
    plans: [
      { planId: 'plan_pro', launchPriceCopMonth: proLaunch, regularPriceCopMonth: proRegular },
      { planId: 'plan_business', launchPriceCopMonth: 260_000, regularPriceCopMonth: 390_000 },
    ],
    launchMonths: 3,
    annualDiscountPercent: 20,
    reason,
  });

  beforeAll(async () => {
    h = await startHarness({ billing: true });
  });
  afterAll(async () => {
    await h.stop();
  });

  it('solo SUPER_ADMIN cambia precios: con versión, motivo y sin pasarse de 5 veces; deja registro', async () => {
    const root = await signIn('SUPER_ADMIN');
    const support = await signIn('SUPPORT_ADMIN');
    const initial = await send('GET', '/cp/pricing', support);
    expect(initial.body).toMatchObject({ version: 1, isDefault: true });
    expect((await mutate('PUT', '/cp/pricing', support, pricing(95_000, 140_000), { 'if-match': '"1"' })).status).toBe(403);
    expect((await mutate('PUT', '/cp/pricing', root, pricing(910_000, 1_365_000), { 'if-match': '"1"' })).status).toBe(422);
    expect((await mutate('PUT', '/cp/pricing', root, pricing(95_000, 140_000, 'corto'), { 'if-match': '"1"' })).status).toBe(422);
    expect((await send('PUT', '/cp/pricing', root, pricing(95_000, 140_000), { 'idempotency-key': key() })).status).toBe(428);
    const saved = await mutate('PUT', '/cp/pricing', root, pricing(95_000, 140_000), { 'if-match': '"1"' });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ version: 2, isDefault: false });
    expect((await mutate('PUT', '/cp/pricing', root, pricing(96_000, 141_000), { 'if-match': '"1"' })).status).toBe(409);
    const audit = await send('GET', '/cp/audit?action=pricing.set', root);
    expect(JSON.stringify(audit.body)).toContain('91.000 → 95.000');
  });

  it('los precios y la promoción vigentes llegan a /billing/plans (con el precio ya descontado)', async () => {
    const root = await signIn('SUPER_ADMIN');
    const now = Date.now();
    const promo = await mutate('POST', '/cp/promotions', root, {
      name: 'Lanzamiento de diciembre',
      percentOff: 20,
      planIds: ['plan_pro'],
      startsAt: new Date(now - 3_600_000).toISOString(),
      endsAt: new Date(now + 20 * 86_400_000).toISOString(),
      active: true,
      reason: 'Campaña de fin de año aprobada',
    });
    expect(promo.status).toBe(201);
    expect(promo.body['status']).toBe('running');
    const tenant = await h.newTenant({ users: true });
    // La caché del origen de precios dura 15 s: la prueba espera a que venza.
    await new Promise((resolve) => setTimeout(resolve, 16_000));
    const plans = await h.call('GET', '/billing/plans', undefined, { authorization: `Bearer ${tenant.tokens.owner}` }, ip());
    const pro = (Array.isArray(plans.body['items']) ? plans.body['items'] : []).map((item) => Object(item)).find((item) => item['id'] === 'plan_pro');
    expect(pro).toMatchObject({ priceCopMonth: 95_000, regularPriceCopMonth: 140_000 });
    expect(pro?.['promotion']).toMatchObject({ percentOff: 20, priceCopMonth: 76_000 });
    const checkout = await h.call(
      'POST',
      '/billing/checkout-sessions',
      { planId: 'plan_pro', interval: 'month' },
      { authorization: `Bearer ${tenant.tokens.owner}`, 'Idempotency-Key': key() },
      ip(),
    );
    expect(checkout.status).toBe(200);
    expect(checkout.body).toMatchObject({ amountCop: 76_000 });
    expect(new URL(String(checkout.body['url'])).searchParams.get('amount-in-cents')).toBe('7600000');
    // Desactivar la promoción la retira (sin borrarla).
    const off = await mutate('PUT', `/cp/promotions/${String(promo.body['id'])}`, root, {
      name: 'Lanzamiento de diciembre', percentOff: 20, planIds: ['plan_pro'], startsAt: promo.body['startsAt'], endsAt: promo.body['endsAt'], active: false, reason: 'Fin anticipado de la campaña',
    }, { 'if-match': '"1"' });
    expect(off.body).toMatchObject({ status: 'inactive', version: 2 });
  });

  it('avisos: texto plano y enlaces seguros; DESIGN_ADMIN lee pero no publica; la landing solo expone lo vigente', async () => {
    const root = await signIn('SUPER_ADMIN');
    const design = await signIn('DESIGN_ADMIN');
    const banner = (over: Record<string, unknown> = {}) => ({ placement: 'top_bar', message: 'Planes con 20 % menos este mes', linkLabel: 'Ver planes', linkUrl: 'https://salepilot.co/precios', tone: 'promo', startsAt: new Date(Date.now() - 3_600_000).toISOString(), endsAt: null, active: true, ...over });
    expect((await mutate('POST', '/cp/banners', design, banner())).status).toBe(403);
    expect((await send('GET', '/cp/banners', design)).status).toBe(200);
    for (const bad of [{ linkUrl: 'javascript:alert(1)' }, { linkUrl: '//malo.example' }, { message: '<img src=x onerror=alert(1)>' }, { linkLabel: null }]) {
      expect((await mutate('POST', '/cp/banners', root, banner(bad))).status).toBe(422);
    }
    const created = await mutate('POST', '/cp/banners', root, banner());
    expect(created.status).toBe(201);
    const landing = await send('GET', '/public/landing', null);
    expect(landing.status).toBe(200);
    expect(JSON.stringify(landing.body)).toContain('Planes con 20 % menos este mes');
    expect(JSON.stringify(landing.body)).not.toMatch(/version|updatedAt|accountId/);
    const off = await mutate('PUT', `/cp/banners/${String(created.body['id'])}`, root, banner({ active: false }), { 'if-match': '"1"' });
    expect(off.body).toMatchObject({ status: 'inactive' });
    expect(JSON.stringify((await send('GET', '/public/landing', null)).body)).not.toContain('Planes con 20 %');
  });
});
