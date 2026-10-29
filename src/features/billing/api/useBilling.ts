import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { billingKeys } from './queryKeys';
import {
  mapPlanDtoToViewModel,
  mapSubscriptionDtoToViewModel,
  mapEntitlementsDtoToViewModel,
  type PlanViewModel,
  type SubscriptionViewModel,
  type EntitlementsViewModel,
  type UsageMetricViewModel,
} from './mappers';

export const usePlans = () => {
  return useQuery<PlanViewModel[], Error>({
    queryKey: billingKeys.plans(),
    queryFn: async () => {
      const response = await apiClient.GET('/billing/plans');
      if (response.error || !response.data) {
        throw new Error('Error al cargar planes de suscripción');
      }
      return response.data.items.map(mapPlanDtoToViewModel);
    },
    staleTime: 5 * 60_000,
  });
};

export const useSubscription = () => {
  return useQuery<SubscriptionViewModel, Error>({
    queryKey: billingKeys.subscription(),
    queryFn: async () => {
      const response = await apiClient.GET('/billing/subscription');
      if (response.error || !response.data) {
        throw new Error('Error al cargar suscripción');
      }
      return mapSubscriptionDtoToViewModel(response.data);
    },
    staleTime: 60_000,
  });
};

export const useEntitlements = () => {
  return useQuery<EntitlementsViewModel, Error>({
    queryKey: billingKeys.entitlements(),
    queryFn: async () => {
      const response = await apiClient.GET('/billing/entitlements');
      if (response.error || !response.data) {
        throw new Error('Error al cargar entitlements');
      }
      return mapEntitlementsDtoToViewModel(response.data);
    },
    staleTime: 60_000,
  });
};

export const useUsage = () => {
  return useQuery<Record<string, UsageMetricViewModel>, Error>({
    queryKey: billingKeys.usage(),
    queryFn: async () => {
      const response = await apiClient.GET('/billing/usage');
      if (response.error || !response.data) {
        throw new Error('Error al cargar consumo de la cuenta');
      }
      
      const metrics: Record<string, UsageMetricViewModel> = {};
      response.data.items.forEach(item => {
        metrics[item.metric] = {
          used: item.count,
          limit: 1000, // Fallback limit as it's not in usage API
          percentage: Math.min(Math.round((item.count / 1000) * 100), 100),
        };
      });
      
      return metrics;
    },
    staleTime: 30_000,
  });
};

export const useRequestTrialExtension = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.POST('/billing/trial/extension-requests');
      if (response.error || !response.data) {
        throw new Error('Error al solicitar extensión del periodo de prueba');
      }
      return response.data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.subscription() });
      queryClient.invalidateQueries({ queryKey: billingKeys.entitlements() });
    },
  });
};

export const useCancelSubscription = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.POST('/billing/subscription/cancel');
      if (response.error || !response.data) {
        throw new Error('Error al cancelar suscripción');
      }
      return response.data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.subscription() });
      queryClient.invalidateQueries({ queryKey: billingKeys.entitlements() });
    },
  });
};

export const useReactivateSubscription = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.POST('/billing/subscription/reactivate');
      if (response.error || !response.data) {
        throw new Error('Error al reactivar suscripción');
      }
      return response.data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.subscription() });
      queryClient.invalidateQueries({ queryKey: billingKeys.entitlements() });
    },
  });
};
