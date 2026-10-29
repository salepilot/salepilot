/**
 * Tipos de Suscripción y Entitlements de Sesión 12B
 */

export type SubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'trial_expired'
  | 'free';

export type PlanId = 'free' | 'pro' | 'business';

export type AccessLevel = 'full' | 'limited' | 'read_only' | 'blocked';

export type TrialUrgency = 'normal' | 'notice' | 'urgent' | 'critical';

export type UserRole = 'owner' | 'admin' | 'manager' | 'agent' | 'viewer';

export interface PlanLimits {
  messages_month: number;
  channels: number;
  seats: number;
  connectors: number;
  ai_tokens: number;
  [key: string]: number;
}

export interface PlanFeatures {
  'channels.instagram'?: boolean;
  'bot.simulator'?: boolean;
  'analytics.export'?: boolean;
  'store.assistant'?: boolean;
  [key: string]: boolean | undefined;
}

export interface SubscriptionData {
  plan: PlanId | string;
  status: SubscriptionStatus;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd: boolean;
  gracePeriodEndsAt?: string | null;
  dataRetentionEndsAt?: string | null;
  trialExtensionAvailable: boolean;
  serverTime: string;
}

export interface EntitlementsData {
  limits: PlanLimits;
  features: PlanFeatures;
  usage?: Record<string, number>;
}

export interface LimitCheckResult {
  metric: string;
  used: number;
  limit: number;
  percentage: number;
  remaining: number;
  isWarning: boolean; // >= 80% and < 100%
  isExceeded: boolean; // >= 100%
}

export interface FeatureAccessResult {
  allowed: boolean;
  requiredPlan?: string;
  reason?: string;
  code?: 'trial_expired' | 'feature_not_in_plan' | 'plan_limit_reached';
}

export type PermissionAction =
  | 'manage_billing'
  | 'manage_team'
  | 'customize_permissions'
  | 'manage_bots'
  | 'sync_odoo'
  | 'edit_catalog'
  | 'delete_product'
  | 'export_data'
  | 'reply_chats'
  | 'take_conversations'
  | 'see_full_pii'
  | 'billing:manage'
  | 'billing:read';

export interface AccessCheckResult {
  allowed: boolean;
  isPlanRestricted?: boolean;
  isRoleRestricted?: boolean;
  requiredPlan?: string;
  requiredRole?: UserRole;
  reason?: string;
  code?: 'trial_expired' | 'feature_not_in_plan' | 'plan_limit_reached';
}

export interface User {
  id: string;
  email: string;
  fullName?: string;
  name?: string;
  role: UserRole;
  tenantId?: string;
  companyName?: string;
}

export type PlanFeature = 
  | (string & keyof PlanFeatures)
  | 'custom_rbac' 
  | 'odoo_sync' 
  | 'advanced_analytics' 
  | 'ai_assistant';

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

export interface EntitlementsState {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  subscription: {
    plan: PlanId | string;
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
      trial: {
        daysRemaining: number;
        totalDays: number;
        percentage: number;
      };
    };
    hasFeature: (feature: PlanFeature) => boolean;
  };
  checkPermission: (action: PermissionAction) => AccessCheckResult;
  can: (action: PermissionAction) => boolean;
}
