// @ts-nocheck
import {
  mockTenants,
  mockTeamMembers,
  mockTeamInvitations,
  mockChannels,
  mockIntegrations,
  mockContacts,
  mockConversations,
  mockMessagesByConversation,
  mockProducts,
  mockCategories,
  mockOrders,
  mockPlans,
  mockBotConfigData,
  mockProductsCompat,
  mockLeads,
  mockBotConfig,
  mockSubscription,
  type Tenant,
  type TeamInvitation,
} from './fixtures';
import { mockDevState } from './devState';
import type {
  TeamMember,
  Channel,
  Integration,
  Contact,
  Conversation,
  Message,
  StoreProductDetail,
  StoreCategory,
  Order,
  Plan,
  BotConfigSchema,
  SubscriptionSchema,
  Entitlements,
  Cart,
  CheckoutDraft,
  Product,
  Lead,
  BotConfig,
  Subscription,
} from '@/shared/api';

class InMemoryDatabase {
  tenants: Tenant[] = [...mockTenants];
  activeTenantId: string = 'tenant-1';

  teamMembers: TeamMember[] = [...mockTeamMembers];
  teamInvitations: TeamInvitation[] = [...mockTeamInvitations];

  channels: Channel[] = [...mockChannels];
  integrations: Integration[] = [...mockIntegrations];

  contacts: Contact[] = [...mockContacts];
  conversations: Conversation[] = [...mockConversations];
  messagesByConversation: Record<string, Message[]> = JSON.parse(JSON.stringify(mockMessagesByConversation)) as Record<string, Message[]>;

  products: StoreProductDetail[] = [...mockProducts];
  categories: StoreCategory[] = [...mockCategories];
  orders: Order[] = [...mockOrders];
  plans: Plan[] = [...mockPlans];
  botConfig: BotConfigSchema = { ...mockBotConfigData };

  // E-commerce state
  carts: Map<string, Cart> = new Map();
  checkouts: Map<string, CheckoutDraft> = new Map();
  idempotentOrders: Map<string, Order> = new Map();
  orderAccessTokens: Map<string, string> = new Map();

  // Onboarding
  onboardingSteps = [
    { id: 'connect_channel', label: 'Conectar un canal de mensajería', completed: true, order: 1 },
    { id: 'sync_catalog', label: 'Configurar o sincronizar el catálogo de productos', completed: true, order: 2 },
    { id: 'test_bot', label: 'Probar el bot en el simulador o canal en vivo', completed: false, order: 3 },
    { id: 'invite_team', label: 'Invitar al equipo comercial', completed: false, order: 4 },
  ];

  trialExtensionRequested: boolean = false;

  // Compatibility fields for legacy tests/views
  get legacyProducts(): Product[] {
    return mockProductsCompat;
  }
  get leads(): Lead[] {
    return mockLeads;
  }
  get legacyBotConfig(): BotConfig {
    return mockBotConfig;
  }
  get legacySubscription(): Subscription {
    return mockSubscription;
  }

  getSubscription(): SubscriptionSchema {
    const dev = mockDevState.getState();
    const serverTime = mockDevState.getSimulatedServerTime();
    const serverTimeIso = serverTime.toISOString();

    switch (dev.subscriptionLifecycle) {
      case 'trialing_day_1':
        return {
          plan: 'pro',
          status: 'trialing',
          trialEndsAt: new Date(serverTime.getTime() + 13 * 24 * 3600 * 1000).toISOString(),
          currentPeriodEnd: new Date(serverTime.getTime() + 13 * 24 * 3600 * 1000).toISOString(),
          cancelAtPeriodEnd: false,
          trialExtensionAvailable: !this.trialExtensionRequested,
          serverTime: serverTimeIso,
        };
      case 'trialing_day_8':
        return {
          plan: 'pro',
          status: 'trialing',
          trialEndsAt: new Date(serverTime.getTime() + 6 * 24 * 3600 * 1000).toISOString(),
          currentPeriodEnd: new Date(serverTime.getTime() + 6 * 24 * 3600 * 1000).toISOString(),
          cancelAtPeriodEnd: false,
          trialExtensionAvailable: !this.trialExtensionRequested,
          serverTime: serverTimeIso,
        };
      case 'trialing_day_11':
        return {
          plan: 'pro',
          status: 'trialing',
          trialEndsAt: new Date(serverTime.getTime() + 3 * 24 * 3600 * 1000).toISOString(),
          currentPeriodEnd: new Date(serverTime.getTime() + 3 * 24 * 3600 * 1000).toISOString(),
          cancelAtPeriodEnd: false,
          trialExtensionAvailable: !this.trialExtensionRequested,
          serverTime: serverTimeIso,
        };
      case 'trialing_last_day':
        return {
          plan: 'pro',
          status: 'trialing',
          trialEndsAt: new Date(serverTime.getTime() + 12 * 3600 * 1000).toISOString(),
          currentPeriodEnd: new Date(serverTime.getTime() + 12 * 3600 * 1000).toISOString(),
          cancelAtPeriodEnd: false,
          trialExtensionAvailable: !this.trialExtensionRequested,
          serverTime: serverTimeIso,
        };
      case 'trial_expired':
        return {
          plan: 'free',
          status: 'trial_expired',
          trialEndsAt: new Date(serverTime.getTime() - 24 * 3600 * 1000).toISOString(),
          currentPeriodEnd: new Date(serverTime.getTime() - 24 * 3600 * 1000).toISOString(),
          dataRetentionEndsAt: new Date(serverTime.getTime() + 60 * 24 * 3600 * 1000).toISOString(),
          cancelAtPeriodEnd: true,
          trialExtensionAvailable: false,
          serverTime: serverTimeIso,
        };
      case 'past_due':
        return {
          plan: 'pro',
          status: 'past_due',
          currentPeriodEnd: new Date(serverTime.getTime() - 2 * 24 * 3600 * 1000).toISOString(),
          gracePeriodEndsAt: new Date(serverTime.getTime() + 3 * 24 * 3600 * 1000).toISOString(),
          cancelAtPeriodEnd: false,
          serverTime: serverTimeIso,
        };
      case 'canceled':
        return {
          plan: 'free',
          status: 'canceled',
          currentPeriodEnd: new Date(serverTime.getTime() - 10 * 24 * 3600 * 1000).toISOString(),
          cancelAtPeriodEnd: true,
          serverTime: serverTimeIso,
        };
      case 'free':
      default:
        return {
          plan: 'free',
          status: 'free',
          cancelAtPeriodEnd: false,
          serverTime: serverTimeIso,
        };
    }
  }

  getEntitlements(): Entitlements {
    const dev = mockDevState.getState();
    const sub = this.getSubscription();

    const isFree = sub.plan === 'free' || sub.status === 'trial_expired' || sub.status === 'canceled';

    const limits = isFree
      ? {
          messages_month: 100,
          channels: 1,
          seats: 1,
          connectors: 0,
          ai_tokens: 10000,
        }
      : {
          messages_month: 2500,
          channels: 4,
          seats: 5,
          connectors: 3,
          ai_tokens: 250000,
        };

    return {
      limits,
      features: {
        'channels.instagram': !isFree && !dev.blockedFeatures['channels.instagram'],
        'bot.simulator': !isFree && !dev.blockedFeatures['bot.simulator'],
        'analytics.export': !isFree && !dev.blockedFeatures['analytics.export'],
        'store.assistant': !isFree && !dev.blockedFeatures['store.assistant'],
      },
    };
  }

  getUsage(): { items: { date: string; metric: string; count: number }[]; nextCursor: string | null } {
    const entitlements = this.getEntitlements();
    const dev = mockDevState.getState();
    const today = new Date().toISOString().split('T')[0];

    const items: { date: string; metric: string; count: number }[] = [];
    const keys: (keyof typeof entitlements.limits)[] = ['messages_month', 'channels', 'seats', 'connectors', 'ai_tokens'];

    keys.forEach((key) => {
      const limit = entitlements.limits[key];
      const pct = dev.usagePercentages[key] ?? 20;
      const used = Math.round((limit * pct) / 100);
      items.push({
        date: today,
        metric: key,
        count: used,
      });
    });

    return { items, nextCursor: null };
  }

  reset(): void {
    this.tenants = [...mockTenants];
    this.activeTenantId = 'tenant-1';
    this.teamMembers = [...mockTeamMembers];
    this.teamInvitations = [...mockTeamInvitations];
    this.channels = [...mockChannels];
    this.integrations = [...mockIntegrations];
    this.contacts = [...mockContacts];
    this.conversations = [...mockConversations];
    this.messagesByConversation = JSON.parse(JSON.stringify(mockMessagesByConversation)) as Record<string, Message[]>;
    this.products = [...mockProducts];
    this.categories = [...mockCategories];
    this.orders = [...mockOrders];
    this.plans = [...mockPlans];
    this.botConfig = { ...mockBotConfigData };
    this.onboardingSteps = [
      { id: 'connect_channel', label: 'Conectar un canal de mensajería', completed: true, order: 1 },
      { id: 'sync_catalog', label: 'Configurar o sincronizar el catálogo de productos', completed: true, order: 2 },
      { id: 'test_bot', label: 'Probar el bot en el simulador o canal en vivo', completed: false, order: 3 },
      { id: 'invite_team', label: 'Invitar al equipo comercial', completed: false, order: 4 },
    ];
    this.carts.clear();
    this.checkouts.clear();
    this.idempotentOrders.clear();
    this.orderAccessTokens.clear();
    this.trialExtensionRequested = false;
    mockDevState.reset();
  }
}

export const db = new InMemoryDatabase();
