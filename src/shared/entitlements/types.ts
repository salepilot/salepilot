/**
 * Tipos de suscripción y entitlements. El servidor es la fuente de verdad: el front solo refleja.
 */
import type { TranslationKey } from '@/shared/i18n/types';

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'trial_expired' | 'free';

export type PlanId = 'free' | 'pro' | 'business';

export type AccessLevel = 'full' | 'limited' | 'read_only' | 'blocked';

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
  bookings?: boolean;
  'channels.instagram'?: boolean;
  'bot.simulator'?: boolean;
  'bot.simulator.ai'?: boolean;
  'analytics.export'?: boolean;
  'store.assistant'?: boolean;
  'assistant.citations'?: boolean;
  'payments.in_chat'?: boolean;
  'crm.pipeline'?: boolean;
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
  serverTime: string;
}

export interface EntitlementsData {
  limits: Record<string, number>;
  features: PlanFeatures;
  usage?: Record<string, number>;
}

export interface LimitCheckResult {
  metric: string;
  used: number;
  limit: number;
  percentage: number;
  remaining: number;
  isWarning: boolean; // >= 80 % y < 100 %
  isExceeded: boolean; // >= 100 %
}

export type GateCode = 'trial_expired' | 'feature_not_in_plan' | 'plan_limit_reached';

export interface FeatureAccessResult {
  allowed: boolean;
  requiredPlan?: string;
  /** Clave del catálogo i18n con la explicación; quien la muestra la traduce. */
  reasonKey?: TranslationKey;
  code?: GateCode;
}

export type PermissionAction =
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
  reasonKey?: TranslationKey;
  code?: GateCode;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  tenantId: string;
  companyName?: string | undefined;
}

export type PlanFeature = keyof PlanFeatures | 'custom_rbac' | 'odoo_sync' | 'advanced_analytics' | 'ai_assistant';

export interface EntitlementsState {
  user: User | null;
  /** null = sin rol confirmado: no se habilita ninguna acción (mínimo privilegio). */
  role: UserRole | null;
  isAuthenticated: boolean;
  subscription: {
    plan: PlanId | string | null;
    isTrialActive: boolean;
    hasFeature: (feature: PlanFeature) => boolean;
  };
  checkPermission: (action: PermissionAction) => AccessCheckResult;
  can: (action: PermissionAction) => boolean;
}
