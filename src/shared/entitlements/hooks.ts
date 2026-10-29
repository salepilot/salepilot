import { useSubscription } from './SubscriptionContext';
import { useRBAC } from './entitlementsContext';
import type { LimitCheckResult, FeatureAccessResult, PermissionAction } from './types';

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

export const useTrial = () => {
  const {
    status,
    isTrialActive,
    trialDaysRemaining,
    trialTotalDays,
    trialUrgency,
    subscription,
    accessLevel,
    serverTime,
  } = useSubscription();

  return {
    status,
    isTrialActive,
    daysRemaining: trialDaysRemaining,
    totalDays: trialTotalDays,
    urgency: trialUrgency,
    accessLevel,
    serverTime,
    trialEndsAt: subscription?.trialEndsAt,
    canExtend: subscription?.trialExtensionAvailable ?? false,
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    dataRetentionEndsAt: subscription?.dataRetentionEndsAt,
  };
};

export const useFeature = (featureKey: string): FeatureAccessResult => {
  const { isFeatureGated } = useSubscription();
  return isFeatureGated(featureKey);
};

export const useLimit = (metricKey: string): LimitCheckResult => {
  const { getLimit } = useSubscription();
  return getLimit(metricKey);
};

/**
 * Hook compuesto para verificar si el usuario puede realizar una acción
 * combinando su rol RBAC Y los entitlements del plan activo.
 */
export const useCan = (action: PermissionAction): { allowed: boolean; reason?: string } => {
  const rbac = useRBAC();
  const sub = useSubscription();

  // 1. Role permission
  const roleCheck = rbac.checkPermission(action);
  if (!roleCheck.allowed) {
    return { allowed: false, reason: roleCheck.reason };
  }

  // 2. Plan entitlements composition
  if (action === 'manage_billing' && sub.status === 'trial_expired' && rbac.role !== 'owner') {
    return {
      allowed: false,
      reason: 'Solo el propietario de la cuenta puede gestionar el plan tras expirar la prueba.',
    };
  }

  return { allowed: true };
};
