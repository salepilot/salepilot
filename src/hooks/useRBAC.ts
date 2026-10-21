import { useAuth } from '../context/AuthContext';
import { useSubscription } from '../context/SubscriptionContext';
import { PermissionAction, UserRole } from '../types/auth';

export interface AccessCheckResult {
  allowed: boolean;
  reason?: string;
  isPlanRestricted?: boolean;
  isRoleRestricted?: boolean;
  requiredRole?: UserRole;
  requiredPlan?: string;
}

export const useRBAC = () => {
  const { user, isAuthenticated } = useAuth();
  const subscription = useSubscription();

  const role: UserRole = user?.role || 'admin';

  /**
   * Evaluates if user can perform an action based on Role + Plan/Trial limitations
   * Using friendly commercial copy (no technical jargon like RBAC).
   */
  const checkPermission = (action: PermissionAction): AccessCheckResult => {
    // 1. Check Team Management: Disabled in Free Trial (only 1 user permitted)
    if (action === 'manage_team' || action === 'customize_permissions') {
      if (subscription.isTrialActive) {
        return {
          allowed: false,
          isPlanRestricted: true,
          requiredPlan: 'Pro',
          reason: 'La prueba gratuita incluye 1 usuario administrador. Para invitar a tu equipo de ventas, actualiza al Plan Pro.'
        };
      }

      if (role !== 'admin') {
        return {
          allowed: false,
          isRoleRestricted: true,
          requiredRole: 'admin',
          reason: 'Solo el administrador de la cuenta puede gestionar usuarios.'
        };
      }

      if (action === 'customize_permissions' && !subscription.hasFeature('custom_rbac')) {
        return {
          allowed: false,
          isPlanRestricted: true,
          requiredPlan: 'Negocios',
          reason: 'La personalización de accesos avanzados está disponible en el Plan Negocios.'
        };
      }
      return { allowed: true };
    }

    // 2. Billing & Plan Management: Admin only
    if (action === 'manage_billing') {
      if (role !== 'admin') {
        return {
          allowed: false,
          isRoleRestricted: true,
          requiredRole: 'admin',
          reason: 'Solo el administrador puede modificar el plan de suscripción.'
        };
      }
      return { allowed: true };
    }

    // 3. Platform Synchronization (Odoo): Completely blocked in free trial
    if (action === 'sync_odoo') {
      if (subscription.isTrialActive) {
        return {
          allowed: false,
          isPlanRestricted: true,
          requiredPlan: 'Pro',
          reason: 'La sincronización automática con Odoo y otras plataformas está disponible a partir del Plan Pro.'
        };
      }

      if (!subscription.hasFeature('odoo_sync')) {
        return {
          allowed: false,
          isPlanRestricted: true,
          requiredPlan: 'Pro',
          reason: 'Tu plan actual no incluye sincronización con Odoo. Actualiza al Plan Pro.'
        };
      }

      if (role === 'viewer') {
        return {
          allowed: false,
          isRoleRestricted: true,
          requiredRole: 'manager',
          reason: 'Tu rol actual es de solo lectura y no puede ejecutar sincronizaciones.'
        };
      }
      return { allowed: true };
    }

    // 4. Bots Management: WhatsApp only in trial, 1 bot limit
    if (action === 'manage_bots') {
      if (role === 'viewer') {
        return {
          allowed: false,
          isRoleRestricted: true,
          requiredRole: 'admin',
          reason: 'Tu rol es de solo lectura y no puede modificar los canales de atención.'
        };
      }
      return { allowed: true };
    }

    // 5. Catalog Editing: Viewers cannot edit
    if (action === 'edit_catalog') {
      if (role === 'viewer') {
        return {
          allowed: false,
          isRoleRestricted: true,
          requiredRole: 'manager',
          reason: 'Tu perfil es de solo lectura y no tiene permisos para editar el catálogo.'
        };
      }
      return { allowed: true };
    }

    // 6. Delete Products: Admin only
    if (action === 'delete_product') {
      if (role !== 'admin') {
        return {
          allowed: false,
          isRoleRestricted: true,
          requiredRole: 'admin',
          reason: 'Solo el administrador principal puede eliminar productos del inventario.'
        };
      }
      return { allowed: true };
    }

    // 7. Chat Replies: Viewers cannot reply
    if (action === 'reply_chats') {
      if (role === 'viewer') {
        return {
          allowed: false,
          isRoleRestricted: true,
          requiredRole: 'manager',
          reason: 'Modo lectura: Solo administradores y vendedores pueden responder a clientes.'
        };
      }
      return { allowed: true };
    }

    return { allowed: true };
  };

  const can = (action: PermissionAction): boolean => {
    return checkPermission(action).allowed;
  };

  return {
    user,
    role,
    subscription,
    checkPermission,
    can,
    isAuthenticated
  };
};
