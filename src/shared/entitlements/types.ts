export type UserRole = 'admin' | 'manager' | 'viewer';

export type PlanFeature = 'odoo_sync' | 'unlimited_bots' | 'custom_rbac' | 'multi_channel' | 'export_data' | 'team_management';

export type PermissionAction =
  | 'manage_billing'
  | 'manage_team'
  | 'customize_permissions'
  | 'manage_bots'
  | 'sync_odoo'
  | 'edit_catalog'
  | 'delete_product'
  | 'export_data'
  | 'reply_chats';

export interface FeatureUsageMetric {
  id: string;
  label: string;
  unit: string;
  current: number;
  max: number;
  remaining: number;
  percentage: number;
  isComplete: boolean;
  canUpgrade: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  customPermissions?: PermissionAction[] | undefined;
}

export interface AccessCheckResult {
  allowed: boolean;
  reason?: string | undefined;
  isPlanRestricted?: boolean | undefined;
  isRoleRestricted?: boolean | undefined;
  requiredRole?: UserRole | undefined;
  requiredPlan?: string | undefined;
}

export interface EntitlementsState {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  subscription: {
    plan: string;
    isTrialActive: boolean;
    trialTotalDays: number;
    trialDaysRemaining: number;
    currentPlanConfig: {
      name: string;
      price: string;
      maxLeadsPerDay: number;
      maxBots: number;
      maxUsers: number;
      maxOdooSyncs: number;
      hasOdoo: boolean;
      canManageTeam: boolean;
    };
    getUsageMetrics: () => {
      leads: FeatureUsageMetric;
      bots: FeatureUsageMetric;
      users: FeatureUsageMetric;
      odoo: FeatureUsageMetric;
      trial: { daysRemaining: number; totalDays: number; percentage: number };
    };
    hasFeature: (feature: PlanFeature) => boolean;
  };
  checkPermission: (action: PermissionAction) => AccessCheckResult;
  can: (action: PermissionAction) => boolean;
}
