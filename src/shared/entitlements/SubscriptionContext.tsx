import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiEvents } from '@/shared/api';
import type {
  SubscriptionStatus,
  SubscriptionData,
  EntitlementsData,
  PlanFeatures,
  PlanFeature,
  PlanLimits,
  LimitCheckResult,
  TrialUrgency,
  FeatureAccessResult,
} from './types';
import {
  calculateRemainingDays,
  getTrialUrgency,
  getAccessLevel,
  checkUsageLimit,
  isFeatureGranted,
} from './pureCalculations';
import { PLANS_CATALOG, PLAN_CONFIGS, type PlanConfig } from './plans';

export { PLAN_CONFIGS };
export type { PlanConfig };

export interface SubscriptionContextValue {
  subscription: SubscriptionData | null;
  entitlements: EntitlementsData | null;
  status: SubscriptionStatus;
  plan: string;
  isTrialActive: boolean;
  trialTotalDays: number;
  trialDaysRemaining: number;
  trialUrgency: TrialUrgency;
  accessLevel: 'full' | 'limited' | 'read_only' | 'blocked';
  serverTime: string;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;

  hasFeature: (featureKey: PlanFeature) => boolean;
  getLimit: (metricKey: string) => LimitCheckResult;
  isFeatureGated: (featureKey: string) => FeatureAccessResult;

  // Backward-compatible helpers for existing views
  currentPlanConfig: PlanConfig;
  getUsageMetrics: () => {
    leads: { id: string; label: string; unit: string; current: number; max: number; remaining: number; percentage: number; isComplete: boolean; canUpgrade: boolean };
    bots: { id: string; label: string; unit: string; current: number; max: number; remaining: number; percentage: number; isComplete: boolean; canUpgrade: boolean };
    users: { id: string; label: string; unit: string; current: number; max: number; remaining: number; percentage: number; isComplete: boolean; canUpgrade: boolean };
    odoo: { id: string; label: string; unit: string; current: number; max: number; remaining: number; percentage: number; isComplete: boolean; canUpgrade: boolean };
    trial: { daysRemaining: number; totalDays: number; percentage: number };
  };
  upgradePlan: (newPlan: string) => void;
  setTrialActive: (active: boolean) => void;
  setTrialDays: (days: number) => void;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const snapshotClientTimeRef = useRef<number>(Date.now());

  // 1. Fetch Subscription from server (source of truth)
  const {
    data: subscriptionData,
    isLoading: isSubLoading,
    error: subError,
    refetch: refetchSubscription,
    dataUpdatedAt,
  } = useQuery({
    queryKey: ['billing', 'subscription'],
    queryFn: async () => {
      snapshotClientTimeRef.current = Date.now();
      const res = await apiClient.GET('/billing/subscription');
      if (res.error || !res.data) {
        throw new Error('Error al consultar estado de suscripción');
      }
      return res.data as SubscriptionData;
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  // 2. Fetch Entitlements from server (source of truth)
  const {
    data: entitlementsData,
    isLoading: isEntLoading,
    refetch: refetchEntitlements,
  } = useQuery({
    queryKey: ['billing', 'entitlements'],
    queryFn: async () => {
      const res = await apiClient.GET('/billing/entitlements');
      if (res.error || !res.data) {
        throw new Error('Error al consultar entitlements');
      }
      return res.data as EntitlementsData;
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  // Refetch when subscription is updated (e.g. from realtime SSE event or mutation)
  useEffect(() => {
    const unsubscribe = apiEvents.on('subscription_updated', () => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
    });
    return unsubscribe;
  }, [queryClient]);

  // Derived state (purely computed from server data, no local storage!)
  const status: SubscriptionStatus = subscriptionData?.status || 'trialing';
  const plan = subscriptionData?.plan || 'pro';
  const isTrialActive = status === 'trialing';

  // Calculate days remaining with client skew offset for display only
  const trialDaysRemaining = useMemo(() => {
    if (!subscriptionData?.trialEndsAt) {
      return isTrialActive ? 14 : 0;
    }
    return calculateRemainingDays(
      subscriptionData.trialEndsAt,
      subscriptionData.serverTime,
      snapshotClientTimeRef.current,
      Date.now()
    );
  }, [subscriptionData?.trialEndsAt, subscriptionData?.serverTime, isTrialActive, dataUpdatedAt]);

  const trialUrgency = useMemo(() => {
    return getTrialUrgency(trialDaysRemaining);
  }, [trialDaysRemaining]);

  const accessLevel = useMemo(() => {
    return getAccessLevel(status);
  }, [status]);

  const hasFeature = React.useCallback(
    (featureKey: PlanFeature): boolean => {
      if (!entitlementsData?.features) return true; // optimistic during load
      return isFeatureGranted(entitlementsData.features as PlanFeatures, String(featureKey));
    },
    [entitlementsData?.features]
  );

  const getLimit = React.useCallback(
    (metricKey: string): LimitCheckResult => {
      const limits = entitlementsData?.limits as PlanLimits | undefined;
      const usage = entitlementsData?.usage;
      const limit = limits?.[metricKey] ?? 2500;
      const used = usage?.[metricKey] ?? 0;
      return checkUsageLimit(used, limit, metricKey);
    },
    [entitlementsData]
  );

  const isFeatureGated = React.useCallback(
    (featureKey: string): FeatureAccessResult => {
      if (hasFeature(featureKey)) {
        return { allowed: true };
      }
      if (status === 'trial_expired') {
        return {
          allowed: false,
          code: 'trial_expired',
          requiredPlan: 'Pro',
          reason: 'Tu prueba gratuita ha finalizado. Actualiza a Pro para continuar usando esta función.',
        };
      }
      return {
        allowed: false,
        code: 'feature_not_in_plan',
        requiredPlan: 'Pro',
        reason: 'Esta función requiere un plan superior. Actualiza a Pro para habilitarla.',
      };
    },
    [hasFeature, status]
  );

  // Fallback compatibility config for previous components
  const currentPlanConfig: PlanConfig = useMemo(() => {
    if (plan === 'business') return PLAN_CONFIGS.business;
    if (plan === 'free') return PLAN_CONFIGS.starter;
    return PLAN_CONFIGS.pro;
  }, [plan]);

  const getUsageMetrics = React.useCallback(() => {
    const messages = getLimit('messages_month');
    const channels = getLimit('channels');
    const seats = getLimit('seats');
    const connectors = getLimit('connectors');

    return {
      leads: {
        id: 'leads',
        label: 'Mensajes / Leads',
        unit: 'mensajes',
        current: messages.used,
        max: messages.limit,
        remaining: messages.remaining,
        percentage: messages.percentage,
        isComplete: messages.isExceeded,
        canUpgrade: true,
      },
      bots: {
        id: 'bots',
        label: 'Canales conectados',
        unit: 'canales',
        current: channels.used,
        max: channels.limit,
        remaining: channels.remaining,
        percentage: channels.percentage,
        isComplete: channels.isExceeded,
        canUpgrade: true,
      },
      users: {
        id: 'users',
        label: 'Usuarios / Asesores',
        unit: 'usuarios',
        current: seats.used,
        max: seats.limit,
        remaining: seats.remaining,
        percentage: seats.percentage,
        isComplete: seats.isExceeded,
        canUpgrade: true,
      },
      odoo: {
        id: 'odoo',
        label: 'Conectores externos',
        unit: 'conectores',
        current: connectors.used,
        max: connectors.limit,
        remaining: connectors.remaining,
        percentage: connectors.percentage,
        isComplete: connectors.isExceeded,
        canUpgrade: true,
      },
      trial: {
        daysRemaining: trialDaysRemaining,
        totalDays: 14,
        percentage: Math.min(100, Math.round(((14 - trialDaysRemaining) / 14) * 100)),
      },
    };
  }, [getLimit, trialDaysRemaining]);

  const upgradePlan = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['billing'] });
  }, [queryClient]);

  const setTrialActive = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['billing'] });
  }, [queryClient]);

  const setTrialDays = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['billing'] });
  }, [queryClient]);

  const value = useMemo<SubscriptionContextValue>(
    () => ({
      subscription: subscriptionData || null,
      entitlements: entitlementsData || null,
      status,
      plan,
      isTrialActive,
      trialTotalDays: 14,
      trialDaysRemaining,
      trialUrgency,
      accessLevel,
      serverTime: subscriptionData?.serverTime || new Date().toISOString(),
      isLoading: isSubLoading || isEntLoading,
      error: (subError as Error) || null,
      refetch: () => {
        refetchSubscription();
        refetchEntitlements();
      },
      hasFeature,
      getLimit,
      isFeatureGated,
      currentPlanConfig,
      getUsageMetrics,
      upgradePlan,
      setTrialActive,
      setTrialDays,
    }),
    [
      subscriptionData,
      entitlementsData,
      status,
      plan,
      isTrialActive,
      trialDaysRemaining,
      trialUrgency,
      accessLevel,
      isSubLoading,
      isEntLoading,
      subError,
      refetchSubscription,
      refetchEntitlements,
      hasFeature,
      getLimit,
      isFeatureGated,
      currentPlanConfig,
      getUsageMetrics,
      upgradePlan,
      setTrialActive,
      setTrialDays,
    ]
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
};

export const useSubscription = (): SubscriptionContextValue => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    // Safe fallback for isolated unit tests rendered outside SubscriptionProvider
    return {
      subscription: null,
      entitlements: null,
      status: 'trialing',
      plan: 'pro',
      isTrialActive: true,
      trialTotalDays: 14,
      trialDaysRemaining: 7,
      trialUrgency: 'normal',
      accessLevel: 'full',
      serverTime: new Date().toISOString(),
      isLoading: false,
      error: null,
      refetch: () => {},
      hasFeature: () => true,
      getLimit: (metricKey) => checkUsageLimit(500, 2500, metricKey),
      isFeatureGated: () => ({ allowed: true }),
      currentPlanConfig: PLAN_CONFIGS.pro,
      getUsageMetrics: () => ({
        leads: { id: 'leads', label: 'Leads', unit: 'leads', current: 500, max: 2500, remaining: 2000, percentage: 20, isComplete: false, canUpgrade: true },
        bots: { id: 'bots', label: 'Bots', unit: 'bots', current: 1, max: 4, remaining: 3, percentage: 25, isComplete: false, canUpgrade: true },
        users: { id: 'users', label: 'Users', unit: 'users', current: 1, max: 5, remaining: 4, percentage: 20, isComplete: false, canUpgrade: true },
        odoo: { id: 'odoo', label: 'Odoo', unit: 'odoo', current: 0, max: 3, remaining: 3, percentage: 0, isComplete: false, canUpgrade: true },
        trial: { daysRemaining: 7, totalDays: 14, percentage: 50 },
      }),
      upgradePlan: () => {},
      setTrialActive: () => {},
      setTrialDays: () => {},
    };
  }
  return context;
};
