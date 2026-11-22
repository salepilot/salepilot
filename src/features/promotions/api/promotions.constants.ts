import type { components } from '@salepilot/contract';
import { panelPath } from '@/shared/navigation';

export type Coupon = components['schemas']['Coupon'];
export type CouponCreate = components['schemas']['CouponCreate'];
export type CouponUpdate = components['schemas']['CouponUpdate'];
export type CouponStatus = components['schemas']['CouponStatus'];
export type CouponKind = Coupon['kind'];

/** Tamaño de página de la lista (contrato: `limit`, por defecto 20). */
export const COUPONS_PAGE_SIZE = 20;

/** Parámetros de la dirección de la lista (identificadores, no texto visible). */
export const COUPON_PARAMS = { query: 'q', status: 'status' } as const;

/** Filtro de estado de la lista: `all` no envía `status`. */
export const COUPON_STATUS_FILTERS = ['all', 'active', 'paused', 'expired', 'exhausted'] as const;
export type CouponStatusFilter = (typeof COUPON_STATUS_FILTERS)[number];
export const DEFAULT_COUPON_STATUS_FILTER: CouponStatusFilter = 'all';

export const COUPON_KINDS = ['percent', 'fixed'] as const satisfies readonly CouponKind[];

/** Límites del contrato (api/openapi.yaml: CouponCreate / CouponUpdate). */
export const COUPON_CODE_MIN = 3;
export const COUPON_CODE_MAX = 24;
export const COUPON_CODE_PATTERN = /^[A-Za-z0-9_-]+$/;
export const COUPON_NAME_MAX = 80;
/** Porcentaje desde 0,01 (contrato: `value` con `multipleOf: 0.01`). */
export const COUPON_PERCENT_MIN = 0.01;
export const COUPON_PERCENT_MAX = 90;
/** Monto fijo mínimo (mayor que cero, en centésimas) y compra mínima desde 1 peso. */
export const COUPON_FIXED_MIN = 0.01;
export const COUPON_MIN_SUBTOTAL_MIN = 1;

/** Código de error del servidor cuando el código de cupón ya existe (409). */
export const COUPON_CODE_TAKEN = 'coupon_code_taken';
export const HTTP_CONFLICT = 409;
export const HTTP_UNPROCESSABLE = 422;

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
export const EMPTY_COUPON_ERROR = 'Respuesta vacía del servidor (cupones)';

/** Rutas internas de Cupones. */
export const COUPONS_PATH = panelPath.promotions();
export const couponNewPath = (): string => panelPath.promotionNew();
export const couponDetailPath = (id: string): string => panelPath.promotion(id);
