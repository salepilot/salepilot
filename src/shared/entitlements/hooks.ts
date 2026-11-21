import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { useSubscription } from './SubscriptionContext';
import { PLAN_CATALOG_QUERY_KEY } from './entitlements.constants';
import { useRBAC } from './entitlementsContext';
import type { LimitCheckResult, FeatureAccessResult, PermissionAction, AccessCheckResult, SubscriptionCapabilities } from './types';

const EMPTY_PLANS_ERROR = 'Respuesta vacía del servidor (planes)';

export { useSubscription };

export const useEntitlements = () => {
  const { entitlements, isLoading, refetch } = useSubscription();
  return {
    entitlements,
    limits: entitlements?.limits,
    features: entitlements?.features,
    usage: entitlements?.usage,
    isLoading,
    refetch,
  };
};

/** Qué puede hacer el negocio con su suscripción (cancelar, reactivar, cambiar de plan): lo decide el servidor. */
export const useSubscriptionCapabilities = (): SubscriptionCapabilities | null => useSubscription().capabilities;

export const useTrial = () => {
  const { status, isTrialActive, trialDaysRemaining, periodDaysRemaining, subscription, accessLevel } = useSubscription();

  return {
    status,
    isTrialActive,
    daysRemaining: trialDaysRemaining,
    periodDaysRemaining,
    accessLevel,
    trialEndsAt: subscription?.trialEndsAt,
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    dataRetentionEndsAt: subscription?.dataRetentionEndsAt,
  };
};

/**
 * La prueba terminada o la suscripción cancelada sin tiempo restante solo deja abrir Plan.
 * Es una guía de experiencia; el servidor sigue decidiendo el acceso real.
 */
export const useSubscriptionRestriction = (): boolean => {
  const { status, periodDaysRemaining } = useTrial();
  return status === 'trial_expired' || (status === 'canceled' && periodDaysRemaining <= 0);
};

export const useFeature = (featureKey: string): FeatureAccessResult => {
  const { isFeatureGated } = useSubscription();
  return isFeatureGated(featureKey);
};

export const useLimit = (metricKey: string): LimitCheckResult | null => {
  const { getLimit } = useSubscription();
  return getLimit(metricKey);
};

/** Verifica si la persona puede hacer una acción combinando su rol y el plan activo. */
export const useCan = (action: PermissionAction): AccessCheckResult => {
  const rbac = useRBAC();

  return rbac.checkPermission(action);
};

export interface PlanCatalogItem {
  id: string;
  name: string;
  priceCopMonth: number;
  regularPriceCopMonth: number;
  launchMonths: number;
  trialDays: number;
  limits: Record<string, number>;
  features: Record<string, boolean>;
}

/** Planes y precios tal como los entrega el servidor (nada se define en el front). */
export const usePlanCatalog = () =>
  useQuery<PlanCatalogItem[], Error>({
    queryKey: PLAN_CATALOG_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.GET('/billing/plans');
      if (!data) throw new Error(EMPTY_PLANS_ERROR);
      return data.items.map(({ id, name, priceCopMonth, regularPriceCopMonth, launchMonths, trialDays, limits, features }) => ({ id, name, priceCopMonth, regularPriceCopMonth, launchMonths, trialDays, limits, features }));
    },
    staleTime: 5 * 60_000,
  });
