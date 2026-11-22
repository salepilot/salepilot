import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import type { components } from '@/shared/api';
import { moneyAmountSchema } from '@/shared/commerce/moneySchema';
import { db } from './db';
import { resolveMockRole } from './authHandlers';
import { findCouponByCode, normalizeCouponCode, toPublicCoupon } from './couponRules';

type Coupon = components['schemas']['Coupon'];
type CouponStatus = components['schemas']['CouponStatus'];

const PAGE_SIZE_DEFAULT = 20;
const CURSOR_PREFIX = 'cur_coupons_';
const CODE_PATTERN = /^[A-Za-z0-9_-]+$/;
const COUPON_STATUSES: readonly CouponStatus[] = ['active', 'paused', 'expired', 'exhausted'];
const PERCENT_MAX = 90;
const PERCENT_MIN = 0.01;

const apiError = (status: number, code: string, message: string, details?: Record<string, unknown>, headers?: Record<string, string>) =>
  HttpResponse.json(
    { code, message, ...(details ? { details } : {}), requestId: `req_${status}_${code}` },
    { status, ...(headers ? { headers } : {}) },
  );

/** Lectura: owner, admin, agent y viewer. Escritura: owner y admin. El panel de escenarios puede cambiar el rol. */
const canWrite = (): boolean => {
  const role = resolveMockRole('owner');
  return role === 'owner' || role === 'admin';
};
const forbidden = () => apiError(403, 'forbidden', 'No tienes permisos suficientes');
const notFound = () => apiError(404, 'not_found', 'Cupón no encontrado');
const validationError = (message: string) => apiError(422, 'validation_error', message);

const dateTime = z.union([z.iso.datetime({ offset: true }), z.null()]);

const createSchema = z.object({
  code: z.string().min(3).max(24).regex(CODE_PATTERN),
  name: z.string().min(1).max(80),
  kind: z.enum(['percent', 'fixed']),
  value: moneyAmountSchema.refine((value) => value > 0),
  minSubtotalCop: moneyAmountSchema.refine((value) => value > 0).nullable().optional(),
  maxRedemptions: z.number().int().min(1).nullable().optional(),
  startsAt: dateTime.optional(),
  endsAt: dateTime.optional(),
});

/** `code`, `kind` y `value` no cambian: un pedido ya cobrado nunca queda con un descuento distinto del que vio la persona. */
const updateSchema = z
  .object({
    name: z.string().min(1).max(80),
    status: z.enum(['active', 'paused']),
    minSubtotalCop: moneyAmountSchema.refine((value) => value > 0).nullable(),
    maxRedemptions: z.number().int().min(1).nullable(),
    startsAt: dateTime,
    endsAt: dateTime,
  })
  .partial()
  .strict();


const offsetFrom = (cursor: string | null): number => Number(cursor?.replace(CURSOR_PREFIX, '') ?? '0') || 0;

const isOrdered = (startsAt: string | null | undefined, endsAt: string | null | undefined): boolean =>
  !startsAt || !endsAt || new Date(startsAt).getTime() < new Date(endsAt).getTime();

const panelCouponHandlers = [
  // GET /promotions/coupons
  http.get('/api/v1/promotions/coupons', ({ request }) => {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const statuses = url.searchParams.getAll('status').filter((value): value is CouponStatus => COUPON_STATUSES.some((status) => status === value));
    const offset = offsetFrom(url.searchParams.get('cursor'));
    const limit = Number(url.searchParams.get('limit')) || PAGE_SIZE_DEFAULT;
    const matches = db.coupons
      .map((coupon) => toPublicCoupon(coupon))
      .filter((coupon) => statuses.length === 0 || statuses.includes(coupon.status))
      .filter((coupon) => !q || coupon.code.toLowerCase().includes(q) || coupon.name.toLowerCase().includes(q))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return HttpResponse.json({
      items: matches.slice(offset, offset + limit),
      nextCursor: offset + limit < matches.length ? `${CURSOR_PREFIX}${offset + limit}` : null,
    });
  }),

  // POST /promotions/coupons
  http.post('/api/v1/promotions/coupons', async ({ request }) => {
    if (!canWrite()) return forbidden();
    const parsed = createSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return validationError('Revisa los datos del cupón');
    const body = parsed.data;
    if (body.kind === 'percent' && (body.value < PERCENT_MIN || body.value > PERCENT_MAX)) return validationError('El porcentaje va de 0,01 a 90');
    if (!isOrdered(body.startsAt, body.endsAt)) return validationError('La vigencia termina antes de empezar');
    const code = normalizeCouponCode(body.code);
    if (findCouponByCode(code)) return apiError(409, 'coupon_code_taken', 'Ya existe un cupón con ese código');
    const coupon: Coupon = {
      id: `cpn_${Date.now()}`,
      code,
      name: body.name,
      kind: body.kind,
      value: body.value,
      minSubtotalCop: body.minSubtotalCop ?? null,
      maxRedemptions: body.maxRedemptions ?? null,
      redemptionsCount: 0,
      startsAt: body.startsAt ?? null,
      endsAt: body.endsAt ?? null,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    db.coupons = [coupon, ...db.coupons];
    return HttpResponse.json(toPublicCoupon(coupon), { status: 201 });
  }),

  // GET /promotions/coupons/{id}
  http.get('/api/v1/promotions/coupons/:id', ({ params }) => {
    const coupon = db.coupons.find((candidate) => candidate.id === params.id);
    return coupon ? HttpResponse.json(toPublicCoupon(coupon)) : notFound();
  }),

  // PATCH /promotions/coupons/{id}
  http.patch('/api/v1/promotions/coupons/:id', async ({ params, request }) => {
    if (!canWrite()) return forbidden();
    const current = db.coupons.find((candidate) => candidate.id === params.id);
    if (!current) return notFound();
    const parsed = updateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return validationError('Revisa los datos del cupón');
    const changes = parsed.data;
    const next: Coupon = {
      ...current,
      ...(changes.name !== undefined ? { name: changes.name } : {}),
      ...(changes.status !== undefined ? { status: changes.status } : {}),
      ...(changes.minSubtotalCop !== undefined ? { minSubtotalCop: changes.minSubtotalCop } : {}),
      ...(changes.maxRedemptions !== undefined ? { maxRedemptions: changes.maxRedemptions } : {}),
      ...(changes.startsAt !== undefined ? { startsAt: changes.startsAt } : {}),
      ...(changes.endsAt !== undefined ? { endsAt: changes.endsAt } : {}),
    };
    if (!isOrdered(next.startsAt, next.endsAt)) return validationError('La vigencia termina antes de empezar');
    db.coupons = db.coupons.map((candidate) => (candidate.id === next.id ? next : candidate));
    return HttpResponse.json(toPublicCoupon(next));
  }),
];

export const couponsHandlers = panelCouponHandlers;
