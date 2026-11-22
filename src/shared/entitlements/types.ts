/**
 * Tipos de suscripción y entitlements. El servidor es la fuente de verdad: el front solo refleja.
 */
import type { components } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'trial_expired' | 'free';

export type PlanId = 'free' | 'pro' | 'business';

export type AccessLevel = 'full' | 'limited' | 'read_only' | 'blocked';

export type UserRole = 'owner' | 'admin' | 'manager' | 'agent' | 'viewer';

/** Límites del plan: se derivan del contrato (`Entitlements.limits`). */
export type PlanLimits = components['schemas']['Entitlements']['limits'];

/** Funciones habilitadas: se deriva del contrato (`Entitlements.features`), nunca a mano. */
export type PlanFeatures = components['schemas']['Entitlements']['features'];

/** Qué puede hacer el negocio con su suscripción hoy: lo decide el servidor (`Subscription.capabilities`). */
export type SubscriptionCapabilities = components['schemas']['SubscriptionCapabilities'];

export interface SubscriptionData {
  plan: PlanId | string;
  status: SubscriptionStatus;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd: boolean;
  gracePeriodEndsAt?: string | null;
  dataRetentionEndsAt?: string | null;
  capabilities?: SubscriptionCapabilities;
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
  /** Crear y cambiar reservas a mano: quienes atienden al público (todos menos solo lectura). */
  | 'manage_bookings'
  /** Configurar profesionales, servicios y ajustes de la agenda: owner y admin. */
  | 'manage_booking_setup'
  /** Crear y cambiar cupones de descuento: solo owner y admin (el servidor decide); la lectura es de todos los roles. */
  | 'manage_promotions'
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
