import React, { createContext, useContext, useMemo } from 'react';
import type { AccessCheckResult, EntitlementsState, PermissionAction, UserRole, User, PlanFeature } from './types';
import { FEATURE_KEYS, REQUIRED_PLAN } from './entitlements.constants';

const DENIED_NO_ROLE: AccessCheckResult = { allowed: false, isRoleRestricted: true, reasonKey: 'entitlements.reasons.noRole' };

const roleDenied = (reasonKey: NonNullable<AccessCheckResult['reasonKey']>, requiredRole: UserRole): AccessCheckResult => ({
  allowed: false,
  isRoleRestricted: true,
  requiredRole,
  reasonKey,
});

/**
 * Combina rol y plan para decidir qué se ofrece en la interfaz. Es experiencia, no seguridad:
 * el servidor valida cada acción. Sin rol confirmado no se habilita nada.
 */
export const evaluatePermission = (
  role: UserRole | null,
  isTrialActive: boolean,
  hasFeature: (feature: PlanFeature) => boolean,
  action: PermissionAction,
): AccessCheckResult => {
  if (role === null) return DENIED_NO_ROLE;
  const isViewer = role === 'viewer';

  switch (action) {
    case 'manage_team':
    case 'customize_permissions': {
      if (isTrialActive) {
        return { allowed: false, isPlanRestricted: true, requiredPlan: REQUIRED_PLAN.pro, reasonKey: 'entitlements.reasons.teamTrial' };
      }
      if (role !== 'admin' && role !== 'owner') return roleDenied('entitlements.reasons.teamRole', 'admin');
      if (action === 'customize_permissions' && !hasFeature(FEATURE_KEYS.customRbac)) {
        return { allowed: false, isPlanRestricted: true, requiredPlan: REQUIRED_PLAN.business, reasonKey: 'entitlements.reasons.customRbacPlan' };
      }
      return { allowed: true };
    }
    case 'manage_billing':
    case 'billing:manage':
      return role === 'owner' || role === 'admin' ? { allowed: true } : roleDenied('entitlements.reasons.billingRole', 'admin');
    case 'billing:read':
      return { allowed: true };
    case 'sync_odoo': {
      if (isTrialActive || !hasFeature(FEATURE_KEYS.odooSync)) {
        return { allowed: false, isPlanRestricted: true, requiredPlan: REQUIRED_PLAN.pro, reasonKey: 'entitlements.reasons.odooPlan' };
      }
      return isViewer ? roleDenied('entitlements.reasons.syncViewer', 'manager') : { allowed: true };
    }
    case 'manage_bots':
      return isViewer ? roleDenied('entitlements.reasons.botsViewer', 'admin') : { allowed: true };
    case 'edit_catalog':
      return isViewer ? roleDenied('entitlements.reasons.catalogViewer', 'manager') : { allowed: true };
    case 'delete_product':
      return role === 'admin' || role === 'owner' ? { allowed: true } : roleDenied('entitlements.reasons.deleteProductRole', 'admin');
    case 'reply_chats':
      return isViewer ? roleDenied('entitlements.reasons.replyViewer', 'manager') : { allowed: true };
    case 'take_conversations':
      return isViewer ? roleDenied('entitlements.reasons.takeViewer', 'agent') : { allowed: true };
    case 'see_full_pii':
      return isViewer ? roleDenied('entitlements.reasons.piiViewer', 'agent') : { allowed: true };
    case 'export_data':
      return { allowed: true };
  }
};

const EntitlementsContext = createContext<EntitlementsState | null>(null);

export interface EntitlementsBridgeProps {
  user: User | null;
  isAuthenticated: boolean;
  subscription: EntitlementsState['subscription'];
  children: React.ReactNode;
}

export const EntitlementsProvider: React.FC<EntitlementsBridgeProps> = ({ user, isAuthenticated, subscription, children }) => {
  const role: UserRole | null = user?.role ?? null;

  const checkPermission = React.useCallback(
    (action: PermissionAction): AccessCheckResult => evaluatePermission(role, subscription.isTrialActive, subscription.hasFeature, action),
    [role, subscription.isTrialActive, subscription.hasFeature],
  );

  const can = React.useCallback((action: PermissionAction): boolean => checkPermission(action).allowed, [checkPermission]);

  const value = useMemo<EntitlementsState>(
    () => ({ user, role, isAuthenticated, subscription, checkPermission, can }),
    [user, role, isAuthenticated, subscription, checkPermission, can],
  );

  return <EntitlementsContext.Provider value={value}>{children}</EntitlementsContext.Provider>;
};

/** Sin proveedor no hay rol ni plan: todo queda denegado (nunca se asume un rol con permisos). */
const UNPROVIDED: EntitlementsState = {
  user: null,
  role: null,
  isAuthenticated: false,
  subscription: { plan: null, isTrialActive: false, hasFeature: () => false },
  checkPermission: () => DENIED_NO_ROLE,
  can: () => false,
};

export const useRBAC = (): EntitlementsState => useContext(EntitlementsContext) ?? UNPROVIDED;
