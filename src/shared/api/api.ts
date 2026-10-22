import type { components } from './schema';

export type User = components['schemas']['User'];
export type Conversation = components['schemas']['Conversation'];
export type Message = components['schemas']['Message'];
export type Contact = components['schemas']['Contact'];
export type Order = components['schemas']['Order'];
export type BotConfig = components['schemas']['BotConfig'];
export type Channel = components['schemas']['Channel'];
export type Integration = components['schemas']['Integration'];
export type TeamMember = components['schemas']['TeamMember'];
export type Plan = components['schemas']['Plan'];
export type Subscription = components['schemas']['Subscription'];
export type Entitlements = components['schemas']['Entitlements'];
export type OnboardingStep = components['schemas']['OnboardingStep'];
export type StoreConfig = components['schemas']['StoreConfig'];
export type StoreCategory = components['schemas']['StoreCategory'];
export type StoreProductSummary = components['schemas']['StoreProductSummary'];
export type StoreProductDetail = components['schemas']['StoreProductDetail'];
export type Cart = components['schemas']['Cart'];
export type CheckoutDraft = components['schemas']['CheckoutDraft'];
export type ApiErrorSchema = components['schemas']['ApiError'];

export type SubscriptionPlan = Subscription['plan'];

// Compatibility type alias for Lead -> Contact
export type Lead = Contact;

// Compatibility type for legacy product structure
export type Product = {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
};
