import type { CouponStatusFilter } from './promotions.constants';

export interface CouponListFilters {
  q?: string | undefined;
  status?: CouponStatusFilter | undefined;
}

export const couponKeys = {
  all: ['coupons'] as const,
  lists: () => [...couponKeys.all, 'list'] as const,
  list: (filters: CouponListFilters = {}) => [...couponKeys.lists(), filters] as const,
  details: () => [...couponKeys.all, 'detail'] as const,
  detail: (id: string) => [...couponKeys.details(), id] as const,
};
