import React, { createContext, useContext, useMemo } from 'react';
import type { AccessCheckResult, EntitlementsState, PermissionAction, UserRole, User, PlanFeature } from './types';

export const evaluatePermission = (
  role: UserRole,
  isTrialActive: boolean,
  hasFeature: (feature: PlanFeature) => boolean,
  action: PermissionAction
): AccessCheckResult => {
  // 1. Team Management
  if (action === 'manage_team' || action === 'customize_permissions') {
    if (isTrialActive) {
      return {
        allowed: false,
        isPlanRestricted: true,
        requiredPlan: 'Pro',
        reason: 'La prueba gratuita incluye 1 usuario administrador. Para invitar a tu equipo de ventas, actualiza al Plan Pro.',
      };
    }
    if (role !== 'admin') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'admin',
        reason: 'Solo el administrador de la cuenta puede gestionar usuarios.',
      };
    }
    if (action === 'customize_permissions' && !hasFeature('custom_rbac')) {
      return {
        allowed: false,
        isPlanRestricted: true,
        requiredPlan: 'Negocios',
        reason: 'La personalización de accesos avanzados está disponible en el Plan Negocios.',
      };
    }
    return { allowed: true };
  }

  // 2. Billing & Plan Management
  if (action === 'manage_billing') {
    if (role !== 'admin') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'admin',
        reason: 'Solo el administrador puede modificar el plan de suscripción.',
      };
    }
    return { allowed: true };
  }

  // 3. Platform Synchronization (Odoo)
  if (action === 'sync_odoo') {
    if (isTrialActive) {
      return {
        allowed: false,
        isPlanRestricted: true,
        requiredPlan: 'Pro',
        reason: 'La sincronización automática con Odoo y otras plataformas está disponible a partir del Plan Pro.',
      };
    }
    if (!hasFeature('odoo_sync')) {
      return {
        allowed: false,
        isPlanRestricted: true,
        requiredPlan: 'Pro',
        reason: 'Tu plan actual no incluye sincronización con Odoo. Actualiza al Plan Pro.',
      };
    }
    if (role === 'viewer') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'manager',
        reason: 'Tu rol actual es de solo lectura y no puede ejecutar sincronizaciones.',
      };
    }
    return { allowed: true };
  }

  // 4. Bots Management
  if (action === 'manage_bots') {
    if (role === 'viewer') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'admin',
        reason: 'Tu rol es de solo lectura y no puede modificar los canales de atención.',
      };
    }
    return { allowed: true };
  }

  // 5. Catalog Editing
  if (action === 'edit_catalog') {
    if (role === 'viewer') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'manager',
        reason: 'Tu perfil es de solo lectura y no tiene permisos para editar el catálogo.',
      };
    }
    return { allowed: true };
  }

  // 6. Delete Products
  if (action === 'delete_product') {
    if (role !== 'admin') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'admin',
        reason: 'Solo el administrador principal puede eliminar productos del inventario.',
      };
    }
    return { allowed: true };
  }

  // 7. Chat Replies
  if (action === 'reply_chats') {
    if (role === 'viewer') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'manager',
        reason: 'Modo lectura: Solo administradores y vendedores pueden responder a clientes.',
      };
    }
    return { allowed: true };
  }

  // 8. Take Conversations
  if (action === 'take_conversations') {
    if (role === 'viewer') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'agent',
        reason: 'Tu rol de solo lectura no permite tomar el control de conversaciones.',
      };
    }
    return { allowed: true };
  }

  // 9. See Full PII
  if (action === 'see_full_pii') {
    if (role === 'viewer') {
      return {
        allowed: false,
        isRoleRestricted: true,
        requiredRole: 'agent',
        reason: 'Tu rol de solo lectura no permite ver datos personales completos.',
      };
    }
    return { allowed: true };
  }

  return { allowed: true };
};

const EntitlementsContext = createContext<EntitlementsState | null>(null);

export interface EntitlementsBridgeProps {
  user: User | null;
  isAuthenticated: boolean;
  subscription: EntitlementsState['subscription'];
  children: React.ReactNode;
}

export const EntitlementsProvider: React.FC<EntitlementsBridgeProps> = ({
  user,
  isAuthenticated,
  subscription,
  children,
}) => {
  const role: UserRole = user?.role || 'admin';

  const checkPermission = React.useCallback(
    (action: PermissionAction): AccessCheckResult => {
      return evaluatePermission(role, subscription.isTrialActive, subscription.hasFeature, action);
    },
    [role, subscription.isTrialActive, subscription.hasFeature]
  );

  const can = React.useCallback(
    (action: PermissionAction): boolean => {
      return checkPermission(action).allowed;
    },
    [checkPermission]
  );

  const value = useMemo<EntitlementsState>(
    () => ({
      user,
      role,
      isAuthenticated,
      subscription,
      checkPermission,
      can,
    }),
    [user, role, isAuthenticated, subscription, checkPermission, can]
  );

  return <EntitlementsContext.Provider value={value}>{children}</EntitlementsContext.Provider>;
};

export const useRBAC = (): EntitlementsState => {
  const context = useContext(EntitlementsContext);
  if (!context) {
    // Fallback safe defaults if used outside provider in isolated tests
    return {
      user: null,
      role: 'admin',
      isAuthenticated: false,
      subscription: {
        plan: 'starter',
        isTrialActive: false,
        trialTotalDays: 7,
        trialDaysRemaining: 0,
        currentPlanConfig: {
          name: 'Iniciador',
          price: '$29',
          maxLeadsPerDay: 50,
          maxBots: 1,
          maxUsers: 1,
          maxOdooSyncs: 0,
          hasOdoo: false,
          canManageTeam: false,
        },
        getUsageMetrics: () => ({
          leads: { id: 'leads', label: '', unit: '', current: 0, max: 0, remaining: 0, percentage: 0, isComplete: false, canUpgrade: false },
          bots: { id: 'bots', label: '', unit: '', current: 0, max: 0, remaining: 0, percentage: 0, isComplete: false, canUpgrade: false },
          users: { id: 'users', label: '', unit: '', current: 0, max: 0, remaining: 0, percentage: 0, isComplete: false, canUpgrade: false },
          odoo: { id: 'odoo', label: '', unit: '', current: 0, max: 0, remaining: 0, percentage: 0, isComplete: false, canUpgrade: false },
          trial: { daysRemaining: 0, totalDays: 0, percentage: 0 },
        }),
        hasFeature: () => true,
      },
      checkPermission: () => ({ allowed: true }),
      can: () => true,
    };
  }
  return context;
};
