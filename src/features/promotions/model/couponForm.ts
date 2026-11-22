/* eslint-disable i18next/no-literal-string -- campos, zona horaria y formatos de fecha: identificadores, no texto visible. */
import { z } from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';
import { TIME_ZONE } from '@/shared/i18n/format.constants';
import { moneyToInput, parseMoneyInput } from '@/shared/commerce/money';
import {
  COUPON_CODE_MAX,
  COUPON_CODE_MIN,
  COUPON_CODE_PATTERN,
  COUPON_FIXED_MIN,
  COUPON_MIN_SUBTOTAL_MIN,
  COUPON_NAME_MAX,
  COUPON_PERCENT_MAX,
  COUPON_PERCENT_MIN,
  type Coupon,
  type CouponCreate,
  type CouponKind,
  type CouponUpdate,
} from '../api/promotions.constants';

export type Translate = (key: TranslationKey) => string;

/** Valores del formulario: todo texto, como lo escribe la persona; el esquema los convierte. */
export interface CouponFormValues {
  code: string;
  name: string;
  kind: CouponKind;
  value: string;
  minSubtotal: string;
  maxRedemptions: string;
  startsAt: string;
  endsAt: string;
}

export const COUPON_FORM_FIELDS = [
  'code',
  'name',
  'kind',
  'value',
  'minSubtotal',
  'maxRedemptions',
  'startsAt',
  'endsAt',
] as const satisfies readonly (keyof CouponFormValues)[];

export const EMPTY_COUPON_FORM: CouponFormValues = {
  code: '',
  name: '',
  kind: 'percent',
  value: '',
  minSubtotal: '',
  maxRedemptions: '',
  startsAt: '',
  endsAt: '',
};

/** Fecha `yyyy-mm-dd` en hora de Colombia a partir de un instante ISO. */
export const isoToBogotaDate = (iso: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
};

/** Inicio o fin del día en Colombia (UTC-5, sin horario de verano) como instante ISO. */
const bogotaDayToIso = (day: string, edge: 'start' | 'end'): string =>
  new Date(`${day}T${edge === 'start' ? '00:00:00' : '23:59:59'}-05:00`).toISOString();

export const couponToFormValues = (coupon: Coupon): CouponFormValues => ({
  code: coupon.code,
  name: coupon.name,
  kind: coupon.kind,
  value: moneyToInput(coupon.value),
  minSubtotal: coupon.minSubtotalCop === null ? '' : moneyToInput(coupon.minSubtotalCop),
  maxRedemptions: coupon.maxRedemptions === null ? '' : String(coupon.maxRedemptions),
  startsAt: isoToBogotaDate(coupon.startsAt),
  endsAt: isoToBogotaDate(coupon.endsAt),
});

const INTEGER = /^\d+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Esquema del formulario (Zod). En edición el código, el tipo y el valor no se validan: no cambian. */
export const buildCouponSchema = (t: Translate, mode: 'create' | 'edit') => {
  const optionalMoney = z
    .string()
    .trim()
    .refine((value) => value === '' || (parseMoneyInput(value) ?? 0) >= COUPON_MIN_SUBTOTAL_MIN, t('promotions.form.errors.minSubtotal'))
    .transform((value) => (value === '' ? null : parseMoneyInput(value)));
  const optionalPositiveInt = z
    .string()
    .trim()
    .refine((value) => value === '' || (INTEGER.test(value) && Number(value) >= 1), t('promotions.form.errors.positiveInteger'))
    .transform((value) => (value === '' ? null : Number(value)));
  const optionalDay = z
    .string()
    .trim()
    .refine((value) => value === '' || DAY.test(value), t('promotions.form.errors.invalidDate'))
    .transform((value) => (value === '' ? null : value));

  return z
    .object({
      code:
        mode === 'create'
          ? z
              .string()
              .trim()
              .min(COUPON_CODE_MIN, t('promotions.form.errors.codeLength'))
              .max(COUPON_CODE_MAX, t('promotions.form.errors.codeLength'))
              .regex(COUPON_CODE_PATTERN, t('promotions.form.errors.codePattern'))
          : z.string(),
      name: z.string().trim().min(1, t('promotions.form.errors.nameRequired')).max(COUPON_NAME_MAX, t('promotions.form.errors.nameLength')),
      kind: z.enum(['percent', 'fixed']),
      value:
        mode === 'create'
          ? z
              .string()
              .trim()
              .refine((value) => parseMoneyInput(value) !== null, t('promotions.form.errors.valueDecimal'))
              .transform((value) => parseMoneyInput(value) ?? 0)
          : z.string().transform((value) => parseMoneyInput(value) ?? 0),
      minSubtotal: optionalMoney,
      maxRedemptions: optionalPositiveInt,
      startsAt: optionalDay,
      endsAt: optionalDay,
    })
    .superRefine((data, context) => {
      if (mode === 'create') {
        if (data.kind === 'percent' && (data.value < COUPON_PERCENT_MIN || data.value > COUPON_PERCENT_MAX)) {
          context.addIssue({ code: 'custom', path: ['value'], message: t('promotions.form.errors.percentRange') });
        }
        if (data.kind === 'fixed' && data.value < COUPON_FIXED_MIN) {
          context.addIssue({ code: 'custom', path: ['value'], message: t('promotions.form.errors.fixedMin') });
        }
      }
      if (data.startsAt && data.endsAt && data.endsAt < data.startsAt) {
        context.addIssue({ code: 'custom', path: ['endsAt'], message: t('promotions.form.errors.endsBeforeStarts') });
      }
    });
};

export type CouponFormOutput = z.output<ReturnType<typeof buildCouponSchema>>;

/** Cuerpo de POST /promotions/coupons. El código viaja tal cual: el servidor lo guarda en mayúsculas. */
export const toCouponCreate = (data: CouponFormOutput): CouponCreate => ({
  code: data.code,
  name: data.name,
  kind: data.kind,
  value: data.value,
  minSubtotalCop: data.minSubtotal,
  maxRedemptions: data.maxRedemptions,
  startsAt: data.startsAt ? bogotaDayToIso(data.startsAt, 'start') : null,
  endsAt: data.endsAt ? bogotaDayToIso(data.endsAt, 'end') : null,
});

/** Cuerpo de PATCH: solo lo editable (`code`, `kind` y `value` no cambian). */
export const toCouponUpdate = (data: CouponFormOutput): CouponUpdate => ({
  name: data.name,
  minSubtotalCop: data.minSubtotal,
  maxRedemptions: data.maxRedemptions,
  startsAt: data.startsAt ? bogotaDayToIso(data.startsAt, 'start') : null,
  endsAt: data.endsAt ? bogotaDayToIso(data.endsAt, 'end') : null,
});
