import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { billingKeys } from './queryKeys';
import {
  mapPlanDtoToViewModel,
  mapSubscriptionDtoToViewModel,
  mapEntitlementsDtoToViewModel,
  mapInvoiceDtoToViewModel,
  type InvoiceViewModel,
  type PlanViewModel,
  type SubscriptionViewModel,
  type EntitlementsViewModel,
  type UsageItemViewModel,
} from './mappers';
import { EMPTY_BILLING_ERROR } from './billing.constants';

const FIVE_MINUTES_MS = 5 * 60_000;
const ONE_MINUTE_MS = 60_000;

export const usePlans = () =>
  useQuery<PlanViewModel[], Error>({
    queryKey: billingKeys.plans(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/billing/plans');
      if (!data) throw new Error(EMPTY_BILLING_ERROR);
      return data.items.map(mapPlanDtoToViewModel);
    },
    staleTime: FIVE_MINUTES_MS,
  });

export const useSubscription = () =>
  useQuery<SubscriptionViewModel, Error>({
    queryKey: billingKeys.subscription(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/billing/subscription');
      if (!data) throw new Error(EMPTY_BILLING_ERROR);
      return mapSubscriptionDtoToViewModel(data);
    },
    staleTime: ONE_MINUTE_MS,
  });

export const useEntitlements = () =>
  useQuery<EntitlementsViewModel, Error>({
    queryKey: billingKeys.entitlements(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/billing/entitlements');
      if (!data) throw new Error(EMPTY_BILLING_ERROR);
      return mapEntitlementsDtoToViewModel(data);
    },
    staleTime: ONE_MINUTE_MS,
  });

/** Consumo diario tal como lo entrega el servidor. */
export const useUsage = () =>
  useQuery<UsageItemViewModel[], Error>({
    queryKey: billingKeys.usage(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/billing/usage');
      if (!data) throw new Error(EMPTY_BILLING_ERROR);
      return data.items.map(({ date, metric, count }) => ({ date, metric, count }));
    },
    staleTime: 30_000,
  });

/** Cobros de la suscripción, tal como los entrega el servidor. */
export const useInvoices = (enabled: boolean, refetchInterval: number | false = false) =>
  useQuery<InvoiceViewModel[], Error>({
    queryKey: billingKeys.invoices(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/billing/invoices');
      if (!data) throw new Error(EMPTY_BILLING_ERROR);
      return data.items.map(mapInvoiceDtoToViewModel);
    },
    enabled,
    staleTime: ONE_MINUTE_MS,
    refetchInterval,
  });

export interface ChangePlanResult {
  mode: 'immediate' | 'period_end';
  effectiveAt: Date;
  /** Solo en una subida: pago alojado por la diferencia; el plan rige cuando la pasarela lo confirma. */
  checkoutUrl: string | null;
  amountCop: number | null;
}

/** Cambia entre planes de pago. El servidor decide si rige ya o al final del periodo. */
export const useChangePlan = () => {
  const queryClient = useQueryClient();
  return useMutation<ChangePlanResult, Error, { planId: 'plan_pro' | 'plan_business'; idempotencyKey: string }>({
    mutationFn: async ({ planId, idempotencyKey }) => {
      const { data } = await apiClient.POST('/billing/subscription/change-plan', {
        params: { header: { 'Idempotency-Key': idempotencyKey } },
        body: { planId },
      });
      if (!data) throw new Error(EMPTY_BILLING_ERROR);
      return { mode: data.mode, effectiveAt: new Date(data.effectiveAt), checkoutUrl: data.checkoutUrl ?? null, amountCop: data.amountCop ?? null };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.all });
    },
  });
};

const useBillingMutation = (call: () => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await call();
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.all });
    },
  });
};

/** Programa la cancelación al final del periodo. */
export const useCancelSubscription = () => useBillingMutation(() => apiClient.POST('/billing/subscription/cancel'));

export const useReactivateSubscription = () => useBillingMutation(() => apiClient.POST('/billing/subscription/reactivate'));
