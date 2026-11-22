import type { components } from '@/shared/api';
import { roundMoney } from '@/shared/commerce/money';
import { db } from './db';

type Coupon = components['schemas']['Coupon'];
type CouponStatus = components['schemas']['CouponStatus'];

/** Estado visible de un cupón: `expired` y `exhausted` los calcula el servidor, nunca se guardan. */
export const couponStatusOf = (coupon: Coupon, now: number = Date.now()): CouponStatus => {
  if (coupon.status === 'paused') return 'paused';
  if (coupon.endsAt !== null && new Date(coupon.endsAt).getTime() < now) return 'expired';
  if (coupon.maxRedemptions !== null && coupon.redemptionsCount >= coupon.maxRedemptions) return 'exhausted';
  return 'active';
};

/** Cupón tal como lo ve el panel (con el estado calculado). */
export const toPublicCoupon = (coupon: Coupon, now: number = Date.now()): Coupon => ({ ...coupon, status: couponStatusOf(coupon, now) });

export const normalizeCouponCode = (code: string): string => code.trim().toUpperCase();

export const findCouponByCode = (code: string): Coupon | undefined => {
  const normalized = normalizeCouponCode(code);
  return db.coupons.find((coupon) => coupon.code === normalized);
};

/** Aún no empezó la vigencia: para el comprador es como no existir. */
const hasStarted = (coupon: Coupon, now: number): boolean => coupon.startsAt === null || new Date(coupon.startsAt).getTime() <= now;

/** Usable hoy: activo, ya vigente, no vencido y con usos disponibles. */
export const isCouponRedeemable = (coupon: Coupon, now: number = Date.now()): boolean =>
  couponStatusOf(coupon, now) === 'active' && hasStarted(coupon, now);

/** Descuento en centésimas (mitad hacia arriba, una sola vez): nunca supera el subtotal con impuestos y no cubre el envío. */
export const discountFor = (coupon: Coupon, subtotalWithTaxCop: number): number => {
  const raw = coupon.kind === 'percent' ? roundMoney((subtotalWithTaxCop * coupon.value) / 100) : coupon.value;
  return Math.max(0, Math.min(raw, subtotalWithTaxCop));
};

export type CouponCheck =
  | { ok: true; coupon: Coupon; discountCop: number }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'minimum'; minSubtotalCop: number; subtotalCop: number };

/** Valida un código contra el subtotal con impuestos del carrito. Sin revelar por qué un código no sirve. */
export const checkCoupon = (code: string, subtotalWithTaxCop: number, now: number = Date.now()): CouponCheck => {
  const coupon = findCouponByCode(code);
  if (!coupon || !isCouponRedeemable(coupon, now)) return { ok: false, reason: 'invalid' };
  if (coupon.minSubtotalCop !== null && subtotalWithTaxCop < coupon.minSubtotalCop) {
    return { ok: false, reason: 'minimum', minSubtotalCop: coupon.minSubtotalCop, subtotalCop: subtotalWithTaxCop };
  }
  return { ok: true, coupon, discountCop: discountFor(coupon, subtotalWithTaxCop) };
};

/** Cuenta un uso al completar el checkout (no al aplicar el código). */
export const redeemCoupon = (code: string): void => {
  const normalized = normalizeCouponCode(code);
  db.coupons = db.coupons.map((coupon) => (coupon.code === normalized ? { ...coupon, redemptionsCount: coupon.redemptionsCount + 1 } : coupon));
};
