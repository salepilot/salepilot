import { describe, expect, it } from 'vitest';
import { BILLING_POLICY, PLAN_CATALOG, defaultPriceBook, pricedPlan } from './catalog.js';
import {
  chargeKindFor,
  decideChargeEvent,
  graceEndsAtOf,
  lapsedStatusOf,
  needsRenewalNotice,
  periodAfterCharge,
  periodPrice,
  quoteRenewal,
  quoteSubscribe,
  quoteUpgrade,
} from './billing.js';
import { addDays, addMonths } from './periods.js';
import { effectiveStatus, type SubscriptionRecord } from './subscription.js';

const NOW = new Date('2026-12-02T15:00:00.000Z');
const book = defaultPriceBook();

const record = (overrides: Partial<SubscriptionRecord> = {}): SubscriptionRecord => ({
  id: 'sub_1',
  tenantId: 'tnt_1',
  planId: 'plan_pro',
  status: 'active',
  trialEndsAt: null,
  currentPeriodEnd: addDays(NOW, 20),
  cancelAtPeriodEnd: false,
  billingInterval: 'month',
  subscribedAt: addDays(NOW, -10),
  pendingPlan: null,
  pendingChangeAt: null,
  createdAt: addDays(NOW, -30),
  manual: false,
  trialExtensions: 0,
  limitBonus: {},
  lastChargeId: null,
  renewalNoticeFor: null,
  ...overrides,
});

const trial = (): SubscriptionRecord =>
  record({ planId: 'plan_free', status: 'trialing', trialEndsAt: addDays(NOW, 1), currentPeriodEnd: null, billingInterval: null, subscribedAt: null });

describe('precio de un periodo', () => {
  const plan = pricedPlan(PLAN_CATALOG.plan_pro, book);

  it('mensual: lanzamiento los primeros 3 meses y luego el regular', () => {
    const since = addDays(NOW, -1);
    expect(periodPrice(plan, 'month', since, NOW, book.terms)).toMatchObject({ priceCop: 91_000, nextPriceCop: 136_500 });
    expect(periodPrice(plan, 'month', since, addMonths(since, 3), book.terms)).toMatchObject({ priceCop: 136_500, nextPriceCop: null });
  });

  it('anual: primer año con lanzamiento y descuento, luego el regular con descuento', () => {
    expect(periodPrice(plan, 'year', null, NOW, book.terms).priceCop).toBe(1_201_200);
    expect(periodPrice(plan, 'year', addMonths(NOW, -12), NOW, book.terms).priceCop).toBe(1_310_400);
  });
});

describe('cotización', () => {
  it('contratar desde la prueba cobra el precio de lanzamiento mensual', () => {
    expect(quoteSubscribe(trial(), 'plan_pro', 'month', NOW, book)).toEqual({ kind: 'subscribe', planId: 'plan_pro', interval: 'month', amountCop: 91_000 });
    expect(quoteSubscribe(trial(), 'plan_business', 'year', NOW, book).amountCop).toBe(Math.round((3 * 260_000 + 9 * 390_000) * 0.8));
  });

  it('la promoción vigente solo aplica al primer cobro mensual de quien nunca pagó', () => {
    const promo = { ...book, promotions: [{ id: 'p1', name: 'Black', percentOff: 20, planIds: ['plan_pro' as const], endsAt: addDays(NOW, 5) }] };
    expect(quoteSubscribe(trial(), 'plan_pro', 'month', NOW, promo).amountCop).toBe(72_800);
    expect(quoteSubscribe(trial(), 'plan_pro', 'year', NOW, promo).amountCop).toBe(1_201_200);
    expect(quoteSubscribe(record({ status: 'canceled' }), 'plan_pro', 'month', NOW, promo).amountCop).toBe(91_000);
  });

  it('volver tras cancelar no reinicia el precio de lanzamiento', () => {
    const lapsed = record({ status: 'canceled', subscribedAt: addMonths(NOW, -6), currentPeriodEnd: addMonths(NOW, -2) });
    expect(quoteSubscribe(lapsed, 'plan_pro', 'month', NOW, book).amountCop).toBe(136_500);
  });

  it('renovar a tiempo cobra el periodo que empieza al terminar el vigente', () => {
    // Suscrito hace 10 días: el periodo siguiente (en 20 días) todavía está en lanzamiento.
    expect(quoteRenewal(record(), 'plan_pro', 'month', NOW, book).amountCop).toBe(91_000);
    // Suscrito hace 3 meses y 1 día: el siguiente ya es regular.
    expect(quoteRenewal(record({ subscribedAt: addDays(addMonths(NOW, -3), -1) }), 'plan_pro', 'month', NOW, book).amountCop).toBe(136_500);
  });

  it('subir de plan cobra la diferencia prorrateada del periodo en curso', () => {
    const start = addMonths(addDays(NOW, 20), -1);
    const halfway = new Date((start.getTime() + addDays(NOW, 20).getTime()) / 2);
    const quote = quoteUpgrade(record({ subscribedAt: start }), 'plan_business', halfway, book);
    expect(quote).toEqual({ kind: 'upgrade', planId: 'plan_business', interval: 'month', amountCop: Math.round((260_000 - 91_000) * 0.5) });
    // Al final del periodo no queda nada por cobrar.
    expect(quoteUpgrade(record(), 'plan_business', addDays(NOW, 20), book)?.amountCop).toBe(0);
  });
});

describe('estado según el reloj del servidor', () => {
  it('vence el periodo: gracia con acceso completo y luego solo lectura', () => {
    const r = record({ currentPeriodEnd: addDays(NOW, -1) });
    expect(lapsedStatusOf(r, NOW)).toBe('past_due');
    expect(effectiveStatus(r, NOW)).toBe('past_due');
    expect(graceEndsAtOf(r)?.getTime()).toBe(addDays(r.currentPeriodEnd ?? NOW, BILLING_POLICY.graceDays).getTime());
    expect(effectiveStatus(r, addDays(NOW, BILLING_POLICY.graceDays))).toBe('canceled');
  });

  it('con la cancelación programada, al vencer termina sin gracia', () => {
    expect(effectiveStatus(record({ currentPeriodEnd: addDays(NOW, -1), cancelAtPeriodEnd: true }), NOW)).toBe('canceled');
  });

  it('un plan asignado a mano no pasa por la gracia (lo gobierna su propio vencimiento)', () => {
    expect(lapsedStatusOf(record({ manual: true, currentPeriodEnd: addDays(NOW, -1) }), NOW)).toBeNull();
  });

  it('con el periodo vigente no cambia nada', () => {
    expect(effectiveStatus(record(), NOW)).toBe('active');
  });
});

describe('qué cobro corresponde', () => {
  it('quien no paga contrata; quien paga renueva solo en la ventana o vencido', () => {
    expect(chargeKindFor(trial(), 'trialing', NOW)).toBe('subscribe');
    expect(chargeKindFor(record({ manual: true }), 'active', NOW)).toBe('subscribe');
    expect(chargeKindFor(record(), 'active', NOW)).toBeNull();
    expect(chargeKindFor(record({ currentPeriodEnd: addDays(NOW, BILLING_POLICY.renewalWindowDays) }), 'active', NOW)).toBe('renewal');
    expect(chargeKindFor(record({ currentPeriodEnd: addDays(NOW, -1) }), 'past_due', NOW)).toBe('renewal');
  });
});

describe('aplicar un cobro aprobado', () => {
  it('contratar fija el plan y el periodo desde ahora; conserva la fecha de la primera suscripción', () => {
    const period = periodAfterCharge(trial(), { kind: 'subscribe', planId: 'plan_pro', interval: 'month' }, NOW);
    expect(period).toEqual({ planId: 'plan_pro', billingInterval: 'month', subscribedAt: NOW, currentPeriodEnd: addMonths(NOW, 1) });
    const back = periodAfterCharge(record({ status: 'canceled', subscribedAt: addMonths(NOW, -6) }), { kind: 'subscribe', planId: 'plan_pro', interval: 'year' }, NOW);
    expect(back.subscribedAt).toEqual(addMonths(NOW, -6));
    expect(back.currentPeriodEnd).toEqual(addMonths(NOW, 12));
  });

  it('renovar a tiempo suma el periodo al fin del vigente; vencido, desde ahora', () => {
    const onTime = record({ currentPeriodEnd: addDays(NOW, 3) });
    expect(periodAfterCharge(onTime, { kind: 'renewal', planId: 'plan_pro', interval: 'month' }, NOW).currentPeriodEnd).toEqual(addMonths(addDays(NOW, 3), 1));
    const lapsed = record({ currentPeriodEnd: addDays(NOW, -1) });
    expect(periodAfterCharge(lapsed, { kind: 'renewal', planId: 'plan_pro', interval: 'month' }, NOW).currentPeriodEnd).toEqual(addMonths(NOW, 1));
  });

  it('subir de plan cambia el plan y conserva el periodo en curso', () => {
    const r = record();
    const period = periodAfterCharge(r, { kind: 'upgrade', planId: 'plan_business', interval: 'month' }, NOW);
    expect(period).toMatchObject({ planId: 'plan_business', billingInterval: 'month', currentPeriodEnd: r.currentPeriodEnd });
  });
});

describe('eventos de la pasarela sobre un cobro', () => {
  const pending = { status: 'pending' as const, transactionId: null };
  const approved = { status: 'approved' as const, transactionId: 'tx1' };

  it('aprobar, rechazar y anular', () => {
    expect(decideChargeEvent('approved', pending, 'tx1')).toBe('approved');
    expect(decideChargeEvent('declined', pending, 'tx1')).toBe('declined');
    expect(decideChargeEvent('error', pending, 'tx1')).toBe('error');
    expect(decideChargeEvent('voided', approved, 'tx1')).toBe('voided');
  });

  it('un rechazo tardío no desaprueba un pago y solo anula la misma transacción', () => {
    expect(decideChargeEvent('declined', approved, 'tx2')).toBeNull();
    expect(decideChargeEvent('voided', approved, 'tx2')).toBeNull();
    expect(decideChargeEvent('approved', approved, 'tx1')).toBeNull();
  });

  it('tras un rechazo se puede reintentar con la misma referencia', () => {
    expect(decideChargeEvent('approved', { status: 'declined', transactionId: 'tx1' }, 'tx2')).toBe('approved');
    expect(decideChargeEvent('pending', pending, 'tx1')).toBeNull();
    expect(decideChargeEvent('unknown', pending, 'tx1')).toBeNull();
  });
});

describe('avisos de renovación', () => {
  it('uno por vencimiento, desde que abre la ventana hasta que termina la gracia', () => {
    const end = addDays(NOW, 5);
    expect(needsRenewalNotice(record({ currentPeriodEnd: addDays(NOW, 20) }), NOW)).toBe(false);
    expect(needsRenewalNotice(record({ currentPeriodEnd: end }), NOW)).toBe(true);
    expect(needsRenewalNotice(record({ currentPeriodEnd: end, renewalNoticeFor: end }), NOW)).toBe(false);
    expect(needsRenewalNotice(record({ currentPeriodEnd: addDays(NOW, -1) }), NOW)).toBe(true);
    expect(needsRenewalNotice(record({ currentPeriodEnd: addDays(NOW, -10) }), NOW)).toBe(false);
  });

  it('no avisa a quien canceló ni a un plan asignado a mano', () => {
    expect(needsRenewalNotice(record({ currentPeriodEnd: addDays(NOW, 5), cancelAtPeriodEnd: true }), NOW)).toBe(false);
    expect(needsRenewalNotice(record({ currentPeriodEnd: addDays(NOW, 5), manual: true }), NOW)).toBe(false);
  });
});
