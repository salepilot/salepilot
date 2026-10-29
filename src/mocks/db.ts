import type { components } from '@/shared/api';
import { createStoreSettingsFixture, type StoreSettingsState } from './fixtures/storeSettings';
import { createStoreBrandingFixture, type StoreBrandingState } from './fixtures/storeBranding';
import {
  tenantsFixture,
  productsFixture,
  categoriesFixture,
  collectionsFixture,
  contactsFixture,
  conversationsFixture,
  conversationMessagesFixture,
  ordersFixture,
  teamFixture,
  teamInvitationsFixture,
  channelsFixture,
  integrationsFixture,
  billingPlansFixture,
  billingSubscriptionFixture,
  billingEntitlementsFixture,
  billingUsageFixture,
  botConfigFixture,
  onboardingProgressFixture,
} from './fixtures';

class MockDatabase {
  tenants = [...tenantsFixture];
  products = [...productsFixture];
  categories = [...categoriesFixture];
  collections = [...collectionsFixture];
  contacts = [...contactsFixture];
  conversations = [...conversationsFixture];
  conversationMessages: Record<string, (typeof conversationMessagesFixture)[string]> = structuredClone(conversationMessagesFixture);
  orders = [...ordersFixture];
  team = [...teamFixture];
  teamInvitations = [...teamInvitationsFixture];
  channels = [...channelsFixture];
  integrations = [...integrationsFixture];
  billingPlans = [...billingPlansFixture];
  billingSubscription: components['schemas']['Subscription'] = { ...billingSubscriptionFixture };
  billingEntitlements = { ...billingEntitlementsFixture };
  billingUsage = { ...billingUsageFixture };
  exportJobs: components['schemas']['ExportJob'][] = [];
  importJobs: components['schemas']['ImportJob'][] = [];
  botConfig = { ...botConfigFixture };
  onboardingProgress = {
    steps: [...onboardingProgressFixture.steps],
    percentage: onboardingProgressFixture.percentage,
    isCompleted: onboardingProgressFixture.isCompleted,
  };
  storeSettings: StoreSettingsState = createStoreSettingsFixture();
  /** Branding por tienda: cada `store_id` tiene su propia versión y sus propios tokens. */
  storeBrandings = new Map<string, StoreBrandingState>();
  carts = new Map<string, components['schemas']['Cart']>();
  checkouts = new Map<string, components['schemas']['CheckoutDraft']>();
  idempotentOrders = new Map<string, Record<string, unknown>>();

  getStoreBranding(storeId: string): StoreBrandingState {
    const existing = this.storeBrandings.get(storeId);
    if (existing) return existing;
    const created = createStoreBrandingFixture();
    this.storeBrandings.set(storeId, created);
    return created;
  }

  setStoreBranding(storeId: string, branding: StoreBrandingState): void {
    this.storeBrandings.set(storeId, branding);
  }

  reset() {
    this.tenants = [...tenantsFixture];
    this.products = [...productsFixture];
    this.categories = [...categoriesFixture];
    this.collections = [...collectionsFixture];
    this.contacts = [...contactsFixture];
    this.conversations = [...conversationsFixture];
    this.conversationMessages = structuredClone(conversationMessagesFixture);
    this.orders = [...ordersFixture];
    this.team = [...teamFixture];
    this.teamInvitations = [...teamInvitationsFixture];
    this.channels = [...channelsFixture];
    this.integrations = [...integrationsFixture];
    this.billingPlans = [...billingPlansFixture];
    this.billingSubscription = { ...billingSubscriptionFixture };
    this.billingEntitlements = { ...billingEntitlementsFixture };
    this.billingUsage = { ...billingUsageFixture };
    this.exportJobs = [];
    this.importJobs = [];
    this.botConfig = { ...botConfigFixture };
    this.onboardingProgress = {
      steps: [...onboardingProgressFixture.steps],
      percentage: onboardingProgressFixture.percentage,
      isCompleted: onboardingProgressFixture.isCompleted,
    };
    this.carts.clear();
    this.checkouts.clear();
    this.storeSettings = createStoreSettingsFixture();
    this.storeBrandings.clear();
    this.idempotentOrders.clear();
  }
}

export const db = new MockDatabase();
