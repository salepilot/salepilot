import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { couponKeys, type CouponListFilters } from './queryKeys';
import {
  COUPONS_PAGE_SIZE,
  EMPTY_COUPON_ERROR,
  type Coupon,
  type CouponCreate,
  type CouponUpdate,
} from './promotions.constants';

export interface CouponsPage {
  items: Coupon[];
  nextCursor: string | null;
}

/** Lista paginada por cursor (GET /promotions/coupons). `status: 'all'` o ausente no filtra. */
export const useCouponsList = (filters: CouponListFilters = {}) =>
  useInfiniteQuery<CouponsPage, Error, { pages: CouponsPage[]; pageParams: (string | null)[] }, ReturnType<typeof couponKeys.list>, string | null>({
    queryKey: couponKeys.list(filters),
    initialPageParam: null,
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.GET('/promotions/coupons', {
        params: {
          query: {
            ...(filters.q ? { q: filters.q } : {}),
            ...(filters.status && filters.status !== 'all' ? { status: [filters.status] } : {}),
            ...(pageParam ? { cursor: pageParam } : {}),
            limit: COUPONS_PAGE_SIZE,
          },
        },
      });
      if (!data) throw new Error(EMPTY_COUPON_ERROR);
      return { items: data.items, nextCursor: data.nextCursor };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 60_000,
    // Una búsqueda o un filtro nuevo no vuelve al esqueleto: se atenúa la lista vigente.
    placeholderData: keepPreviousData,
  });

/** Un cupón (GET /promotions/coupons/{id}). */
export const useCoupon = (id: string | undefined) =>
  useQuery<Coupon, Error>({
    queryKey: couponKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) throw new Error(EMPTY_COUPON_ERROR);
      const { data } = await apiClient.GET('/promotions/coupons/{id}', { params: { path: { id } } });
      if (!data) throw new Error(EMPTY_COUPON_ERROR);
      return data;
    },
    enabled: Boolean(id),
    staleTime: 60_000,
  });

/** Crea un cupón (POST /promotions/coupons). El servidor lo guarda en mayúsculas y lo deja `active`. */
export const useCreateCoupon = () => {
  const queryClient = useQueryClient();
  return useMutation<Coupon, Error, CouponCreate>({
    mutationFn: async (body) => {
      const { data } = await apiClient.POST('/promotions/coupons', { body });
      if (!data) throw new Error(EMPTY_COUPON_ERROR);
      return data;
    },
    onSuccess: (coupon) => {
      queryClient.setQueryData(couponKeys.detail(coupon.id), coupon);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: couponKeys.lists() });
    },
  });
};

/** Cambia nombre, vigencia, tope de usos o pausa (PATCH /promotions/coupons/{id}). */
export const useUpdateCoupon = () => {
  const queryClient = useQueryClient();
  return useMutation<Coupon, Error, { id: string; changes: CouponUpdate }>({
    mutationFn: async ({ id, changes }) => {
      const { data } = await apiClient.PATCH('/promotions/coupons/{id}', { params: { path: { id } }, body: changes });
      if (!data) throw new Error(EMPTY_COUPON_ERROR);
      return data;
    },
    onSuccess: (coupon) => {
      queryClient.setQueryData(couponKeys.detail(coupon.id), coupon);
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: couponKeys.detail(variables.id) });
      void queryClient.invalidateQueries({ queryKey: couponKeys.lists() });
    },
  });
};
