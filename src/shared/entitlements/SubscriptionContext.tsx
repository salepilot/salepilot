import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiEvents } from '@/shared/api';
import type { SubscriptionStatus, SubscriptionData, EntitlementsData, PlanFeature, SubscriptionCapabilities, LimitCheckResult, FeatureAccessResult, AccessLevel } from './types';
import { calculateRemainingDays, getAccessLevel, checkUsageLimit, isFeatureGranted } from './pureCalculations';
import { BILLING_QUERY_KEY, BILLING_STALE_MS, ENTITLEMENTS_QUERY_KEY, REQUIRED_PLAN, SUBSCRIPTION_QUERY_KEY } from './entitlements.constants';

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
const EMPTY_BILLING_ERROR = 'Respuesta vacía del servidor (suscripción)';
const CLOCK_TICK_MS = 60_000;

export interface SubscriptionContextValue {
  subscription: SubscriptionData | null;
  entitlements: EntitlementsData | null;
  /** null mientras el servidor no responde: no se asume ningún plan ni estado. */
  status: SubscriptionStatus | null;
  plan: string | null;
  /** Acciones de suscripción que el servidor habilita hoy; null mientras no responde (no se ofrece ninguna). */
  capabilities: SubscriptionCapabilities | null;
  isTrialActive: boolean;
  trialDaysRemaining: number;
  /** Días que quedan del periodo pagado (solo para mostrar, p. ej. suscripción cancelada). */
  periodDaysRemaining: number;
  accessLevel: AccessLevel;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;

  hasFeature: (featureKey: PlanFeature) => boolean;
  /** null si el servidor no informó el límite de esa métrica. */
  getLimit: (metricKey: string) => LimitCheckResult | null;
  isFeatureGated: (featureKey: string) => FeatureAccessResult;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(undefined);

/** `enabled` = false en páginas públicas: sin sesión no se piden plan ni entitlements (evita 401). */
export const SubscriptionProvider: React.FC<{ children: React.ReactNode; enabled?: boolean }> = ({ children, enabled = true }) => {
  const queryClient = useQueryClient();
  // Reloj que avanza cada minuto solo para mostrar los días de prueba restantes.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const subscriptionQuery = useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEY,
    queryFn: async (): Promise<SubscriptionData> => {
      const { data } = await apiClient.GET('/billing/subscription');
      if (!data) throw new Error(EMPTY_BILLING_ERROR);
      return data;
    },
    staleTime: BILLING_STALE_MS,
    refetchOnWindowFocus: true,
    enabled,
  });

  const entitlementsQuery = useQuery({
    queryKey: ENTITLEMENTS_QUERY_KEY,
    queryFn: async (): Promise<EntitlementsData> => {
      const { data } = await apiClient.GET('/billing/entitlements');
      if (!data) throw new Error(EMPTY_BILLING_ERROR);
      return data;
    },
    staleTime: BILLING_STALE_MS,
    refetchOnWindowFocus: true,
    enabled,
  });

  const subscription = subscriptionQuery.data ?? null;
  const entitlements = entitlementsQuery.data ?? null;

  // El servidor avisa cuando cambia el plan (pago, vencimiento, cancelación).
  useEffect(() => {
    const unsubscribe = apiEvents.on('subscription_updated', () => {
      void queryClient.invalidateQueries({ queryKey: BILLING_QUERY_KEY });
    });
    return unsubscribe;
  }, [queryClient]);

  const status: SubscriptionStatus | null = subscription?.status ?? null;
  const isTrialActive = status === 'trialing';
  const dataUpdatedAt = subscriptionQuery.dataUpdatedAt;

  // Solo para mostrar los días: el acceso lo decide el estado que manda el servidor.
  // dataUpdatedAt es la hora local en que llegó la respuesta: sirve para medir el desfase con el servidor.
  const trialDaysRemaining = useMemo(
    () => calculateRemainingDays(subscription?.trialEndsAt, subscription?.serverTime, dataUpdatedAt, now),
    [subscription?.trialEndsAt, subscription?.serverTime, dataUpdatedAt, now],
  );

  const periodDaysRemaining = useMemo(
    () => calculateRemainingDays(subscription?.currentPeriodEnd, subscription?.serverTime, dataUpdatedAt, now),
    [subscription?.currentPeriodEnd, subscription?.serverTime, dataUpdatedAt, now],
  );

  const accessLevel = useMemo<AccessLevel>(() => (status ? getAccessLevel(status) : 'full'), [status]);

  const features = entitlements?.features;
  const hasFeature = React.useCallback(
    (featureKey: PlanFeature): boolean => isFeatureGranted(features, String(featureKey)),
    [features],
  );

  const getLimit = React.useCallback(
    (metricKey: string): LimitCheckResult | null => {
      const limit = entitlements?.limits[metricKey];
      if (limit === undefined) return null;
      return checkUsageLimit(entitlements?.usage?.[metricKey] ?? 0, limit, metricKey);
    },
    [entitlements],
  );

  const isFeatureGated = React.useCallback(
    (featureKey: string): FeatureAccessResult => {
      if (hasFeature(featureKey)) return { allowed: true };
      return status === 'trial_expired'
        ? { allowed: false, code: 'trial_expired', requiredPlan: REQUIRED_PLAN.pro, reasonKey: 'entitlements.reasons.trialExpiredFeature' }
        : { allowed: false, code: 'feature_not_in_plan', requiredPlan: REQUIRED_PLAN.pro, reasonKey: 'entitlements.reasons.featureNotInPlan' };
    },
    [hasFeature, status],
  );

  const refetchSubscription = subscriptionQuery.refetch;
  const refetchEntitlements = entitlementsQuery.refetch;

  const value = useMemo<SubscriptionContextValue>(
    () => ({
      subscription,
      entitlements,
      status,
      plan: subscription?.plan ?? null,
      capabilities: subscription?.capabilities ?? null,
      isTrialActive,
      trialDaysRemaining,
      periodDaysRemaining,
      accessLevel,
      isLoading: subscriptionQuery.isLoading || entitlementsQuery.isLoading,
      error: subscriptionQuery.error ?? entitlementsQuery.error ?? null,
      refetch: () => {
        void refetchSubscription();
        void refetchEntitlements();
      },
      hasFeature,
      getLimit,
      isFeatureGated,
    }),
    [subscription, entitlements, status, isTrialActive, trialDaysRemaining, periodDaysRemaining, accessLevel, subscriptionQuery.isLoading, entitlementsQuery.isLoading, subscriptionQuery.error, entitlementsQuery.error, refetchSubscription, refetchEntitlements, hasFeature, getLimit, isFeatureGated],
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
};

/** Sin proveedor no se sabe nada del plan: no se concede ninguna función. */
const UNPROVIDED: SubscriptionContextValue = {
  subscription: null,
  entitlements: null,
  status: null,
  plan: null,
  capabilities: null,
  isTrialActive: false,
  trialDaysRemaining: 0,
  periodDaysRemaining: 0,
  accessLevel: 'full',
  isLoading: false,
  error: null,
  refetch: () => undefined,
  hasFeature: () => false,
  getLimit: () => null,
  isFeatureGated: () => ({ allowed: false, code: 'feature_not_in_plan', reasonKey: 'entitlements.reasons.featureNotInPlan' }),
};

export const useSubscription = (): SubscriptionContextValue => useContext(SubscriptionContext) ?? UNPROVIDED;
