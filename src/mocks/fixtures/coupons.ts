import type { components } from '@/shared/api';

type Coupon = components['schemas']['Coupon'];

/**
 * Cupones de ejemplo (PROPUESTA 0.5.0, R13). Los importes van en pesos COP enteros, igual que `priceCop` del
 * catálogo del mock. `status` guarda solo `active` o `paused`: `expired` y `exhausted` los calcula el servidor al leer.
 */
export const MOCK_COUPON_CODES = {
  activePercent: 'BIENVENIDA10',
  activeFixedWithMinimum: 'MENOS5MIL',
  paused: 'PAUSADO15',
  expired: 'VENCIDO20',
  exhausted: 'AGOTADO25',
} as const;

/** Tope de intentos fallidos por borrador antes de responder 429 (PROPUESTA ajustable; en el servidor real se limita por IP). */
export const MOCK_COUPON_MAX_FAILED_ATTEMPTS = 5;
export const MOCK_COUPON_RETRY_AFTER_SECONDS = 30;

export const createCouponsFixture = (): Coupon[] => [
  {
    id: 'cpn_1001',
    code: MOCK_COUPON_CODES.activePercent,
    name: 'Bienvenida 10 %',
    kind: 'percent',
    value: 10,
    minSubtotalCop: null,
    maxRedemptions: 100,
    redemptionsCount: 12,
    startsAt: null,
    endsAt: null,
    status: 'active',
    createdAt: '2026-09-01T15:00:00.000Z',
  },
  {
    id: 'cpn_1002',
    code: MOCK_COUPON_CODES.activeFixedWithMinimum,
    name: '5.000 pesos de descuento desde 50.000',
    kind: 'fixed',
    value: 5000,
    minSubtotalCop: 50000,
    maxRedemptions: null,
    redemptionsCount: 3,
    startsAt: null,
    endsAt: null,
    status: 'active',
    createdAt: '2026-09-10T15:00:00.000Z',
  },
  {
    id: 'cpn_1003',
    code: MOCK_COUPON_CODES.paused,
    name: 'Pausado 15 %',
    kind: 'percent',
    value: 15,
    minSubtotalCop: null,
    maxRedemptions: null,
    redemptionsCount: 0,
    startsAt: null,
    endsAt: null,
    status: 'paused',
    createdAt: '2026-09-15T15:00:00.000Z',
  },
  {
    id: 'cpn_1004',
    code: MOCK_COUPON_CODES.expired,
    name: 'Vencido 20 %',
    kind: 'percent',
    value: 20,
    minSubtotalCop: null,
    maxRedemptions: null,
    redemptionsCount: 8,
    startsAt: '2024-06-01T05:00:00.000Z',
    endsAt: '2024-12-31T04:59:59.000Z',
    status: 'active',
    createdAt: '2024-05-20T15:00:00.000Z',
  },
  {
    id: 'cpn_1005',
    code: MOCK_COUPON_CODES.exhausted,
    name: 'Agotado 25 %',
    kind: 'percent',
    value: 25,
    minSubtotalCop: null,
    maxRedemptions: 50,
    redemptionsCount: 50,
    startsAt: null,
    endsAt: null,
    status: 'active',
    createdAt: '2026-08-01T15:00:00.000Z',
  },
];
