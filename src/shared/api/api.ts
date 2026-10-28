import type { components } from './schema';

// OpenAPI 3.1 Contract Models (Fuente de Verdad)
export type User = components['schemas']['User'];
export type Conversation = components['schemas']['Conversation'];
export type Message = components['schemas']['Message'];
export type Contact = components['schemas']['Contact'];
export type Order = components['schemas']['Order'];
export type BotConfigSchema = components['schemas']['BotConfig'];
export type Channel = components['schemas']['Channel'];
export type Integration = components['schemas']['Integration'];
export type TeamMember = components['schemas']['TeamMember'];
export type Plan = components['schemas']['Plan'];
export type SubscriptionSchema = components['schemas']['Subscription'];
export type Entitlements = components['schemas']['Entitlements'];
export type OnboardingStep = components['schemas']['OnboardingStep'];
export type StoreConfig = components['schemas']['StoreConfig'];
export type StoreCategory = components['schemas']['StoreCategory'];
export type StoreProductSummary = components['schemas']['StoreProductSummary'];
export type StoreProductDetail = components['schemas']['StoreProductDetail'];
export type CatalogProduct = components['schemas']['CatalogProduct'];
export type CatalogProductInput = components['schemas']['CatalogProductInput'];
export type CatalogProductStatus = components['schemas']['CatalogProductStatus'];
export type CatalogProductVariant = components['schemas']['CatalogProductVariant'];
export type CatalogCategory = components['schemas']['CatalogCategory'];
export type CatalogCollection = components['schemas']['CatalogCollection'];
export type CatalogProductImage = components['schemas']['CatalogProductImage'];
export type Cart = components['schemas']['Cart'];
export type CheckoutDraft = components['schemas']['CheckoutDraft'];
export type ApiErrorSchema = components['schemas']['ApiError'];
export type AssistantStreamBlock = components['schemas']['AssistantStreamBlock'];

// Planes del contrato OpenAPI 3.1
export type ContractPlan = components['schemas']['Subscription']['plan'];

// Plan de suscripción para compatibilidad con componentes y mocks existentes
export type SubscriptionPlan = 'starter' | 'pro' | 'business';

// Tipos de compatibilidad para datos existentes del front
export type Lead = {
  id: string;
  name: string;
  lastMessage: string;
  status: 'active' | 'closed';
};

export type BotConfig = {
  id?: string;
  welcomeMessage: string;
  defaultFallbackMessage?: string;
  autoHandoffEnabled?: boolean;
  maxUnansweredMessages?: number;
  businessHours?: {
    enabled: boolean;
    schedule: { dayOfWeek: number; startTime: string; endTime: string }[];
  };
  promptInstructions?: string;
};

export type Subscription = {
  plan: SubscriptionPlan;
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'trial_expired' | 'free';
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
  gracePeriodEndsAt?: string | null;
  dataRetentionEndsAt?: string | null;
  trialExtensionAvailable?: boolean;
  serverTime?: string;
  nextBillingDate?: string;
};
