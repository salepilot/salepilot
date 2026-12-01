import type { components } from '@/shared/api';
import {
  createStorePaymentsFixture,
  createStorePolicyVersionsFixture,
  createStoreSettingsFixture,
  type StorePaymentsState,
  type StorePolicyVersionSnapshot,
  type StoreSettingsState,
} from './fixtures/storeSettings';
import { createBookingState, type BookingState } from './bookings/state';
import { createPaymentIncidentsFixture } from './fixtures/paymentIncidents';
import {
  tenantsFixture,
  productsFixture,
  categoriesFixture,
  collectionsFixture,
  contactsFixture,
  conversationsFixture,
  conversationMessagesFixture,
  opportunitiesFixture,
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
  storeMediaFixture,
} from './fixtures';

export interface StoreExtensionRecord {
  id: string;
  name: string;
  description: string;
  slot: components['schemas']['StoreExtensionSlot'];
  src: string;
  height: number;
  enabled: boolean;
}

/**
 * Dos extensiones de ejemplo para las pruebas; los dominios son de muestra y no existen. El registro de SalePilot nace
 * vacío (ninguna está revisada), así que la base simulada no las trae: la lista empieza sin extensiones, como el API.
 */
export const createSampleStoreExtensions = (): StoreExtensionRecord[] => [
  {
    id: 'ext_loyalty',
    name: 'Programa de puntos',
    description: 'Muestra los puntos que suma el cliente con su compra.',
    slot: 'cart_end',
    src: 'https://apps.ejemplo.co/loyalty/widget',
    height: 120,
    enabled: false,
  },
  {
    id: 'ext_reviews',
    name: 'Reseñas verificadas',
    description: 'Muestra las reseñas de compradores bajo la ficha del producto.',
    slot: 'product_end',
    src: 'https://apps.ejemplo.co/reviews/widget',
    height: 320,
    enabled: false,
  },
];

/** Entrega de la tienda de ejemplo: dos opciones activas con costo y plazo escritos por el negocio. */
const createDeliveryOptions = (): components['schemas']['StoreDeliveryOption'][] => [
  { id: 'del_standard', name: 'Envío nacional por transportadora', costCop: 12000, estimatedDays: '3 a 5 días hábiles', isEnabled: true },
  { id: 'del_express', name: 'Envío express (solo Medellín)', costCop: 18000, estimatedDays: 'Mismo día si pagas antes de las 2:00 p. m.', isEnabled: true },
];

export interface StoreAppearanceSnapshot {
  id: string;
  publishedAt: string;
  publishedByName: string;
  appearance: components['schemas']['StoreAppearance'];
}

class MockDatabase {
  tenants = [...tenantsFixture];
  products = [...productsFixture];
  categories = [...categoriesFixture];
  collections = [...collectionsFixture];
  contacts = [...contactsFixture];
  conversations = [...conversationsFixture];
  conversationMessages: Record<string, (typeof conversationMessagesFixture)[string]> = structuredClone(conversationMessagesFixture);
  opportunities = [...opportunitiesFixture];
  orders = [...ordersFixture];
  /** Incidentes de pago (dinero que no encaja con un pedido) y el libro de reembolsos por pedido. */
  paymentIncidents: components['schemas']['PaymentIncident'][] = createPaymentIncidentsFixture();
  orderRefunds: Record<string, components['schemas']['OrderRefund'][]> = {};
  /** Claves de idempotencia de reembolsos ya usadas: repetir con los mismos datos devuelve el mismo reembolso. */
  refundKeys = new Map<string, { orderId: string; reason: string; requestedAmountCop: number | null; refundId: string }>();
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
  callbackRequests: components['schemas']['CallbackRequest'][] = [];
  botConfig: components['schemas']['BotConfig'] = { ...botConfigFixture };
  /** Borrador del bot: null = igual a lo publicado. `botConfig` es lo publicado (lo que lee el bot en vivo). */
  botDraft: components['schemas']['BotConfig'] | null = null;
  botDraftVersion = 1;
  /** Versiones publicadas del bot (snapshots inmutables, más reciente primero). */
  botConfigVersions: { id: string; publishedAt: string; publishedByName: string; config: components['schemas']['BotConfig'] }[] = [];
  botStatus: components['schemas']['BotStatus'] = { status: 'active', updatedAt: new Date().toISOString() };
  onboardingProgress = {
    steps: [...onboardingProgressFixture.steps],
    percentage: onboardingProgressFixture.percentage,
    isCompleted: onboardingProgressFixture.isCompleted,
  };
  storeSettings: StoreSettingsState = createStoreSettingsFixture();
  /** Versiones publicadas de las políticas (inmutables, más reciente primero). */
  storePolicyVersions: StorePolicyVersionSnapshot[] = createStorePolicyVersionsFixture(this.storeSettings.policies);
  /** Versiones publicadas de la apariencia (snapshots inmutables, más reciente primero). */
  storeAppearanceVersions: StoreAppearanceSnapshot[] = [];
  /** Reglas de compra que define el propietario (sin valor por defecto: null = sin regla). */
  /** Extensiones instaladas por SalePilot en la tienda (el propietario solo las activa o apaga). */
  storeExtensions: StoreExtensionRecord[] = [];
  /** Recorrido de ayuda del editor de apariencia: preferencia de la persona (el servidor es la fuente). */
  appearanceTourCompleted = false;
  botTourCompleted = false;
  storePurchaseRules: components['schemas']['StorePurchaseRules'] = { freeShippingFromCop: null, minimumOrderCop: null };
  /** Opciones de entrega que define el negocio (`/store-settings/delivery-options`); la tienda ofrece las activas. */
  storeDeliveryOptions: components['schemas']['StoreDeliveryOption'][] = createDeliveryOptions();
  /** Biblioteca de medios de la tienda (imágenes ya subidas). */
  storeMedia = [...storeMediaFixture];
  storePayments: StorePaymentsState = createStorePaymentsFixture();
  /** Agenda y reservas: ajustes, servicios reservables, profesionales, reservas y lista de espera. */
  bookings: BookingState = createBookingState(this.products);
  carts = new Map<string, components['schemas']['Cart']>();
  checkouts = new Map<string, components['schemas']['CheckoutDraft']>();
  idempotentOrders = new Map<string, Record<string, unknown>>();
  /** Pedidos recién creados por la tienda: solo se consultan tras canjear su token (id → token). */
  storeOrderTokens = new Map<string, string>();

  reset() {
    this.tenants = [...tenantsFixture];
    this.products = [...productsFixture];
    this.categories = [...categoriesFixture];
    this.collections = [...collectionsFixture];
    this.contacts = [...contactsFixture];
    this.conversations = [...conversationsFixture];
    this.conversationMessages = structuredClone(conversationMessagesFixture);
    this.opportunities = [...opportunitiesFixture];
    this.orders = [...ordersFixture];
    this.paymentIncidents = createPaymentIncidentsFixture();
    this.orderRefunds = {};
    this.refundKeys.clear();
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
    this.callbackRequests = [];
    this.botConfig = { ...botConfigFixture };
    this.botDraft = null;
    this.botDraftVersion = 1;
    this.botConfigVersions = [];
    this.botStatus = { status: 'active', updatedAt: new Date().toISOString() };
    this.onboardingProgress = {
      steps: [...onboardingProgressFixture.steps],
      percentage: onboardingProgressFixture.percentage,
      isCompleted: onboardingProgressFixture.isCompleted,
    };
    this.carts.clear();
    this.checkouts.clear();
    this.storeSettings = createStoreSettingsFixture();
    this.storePolicyVersions = createStorePolicyVersionsFixture(this.storeSettings.policies);
    this.storeAppearanceVersions = [];
    this.storePurchaseRules = { freeShippingFromCop: null, minimumOrderCop: null };
    this.storeDeliveryOptions = createDeliveryOptions();
    this.storeExtensions = [];
    this.appearanceTourCompleted = false;
    this.botTourCompleted = false;
    this.storeMedia = [...storeMediaFixture];
    this.storePayments = createStorePaymentsFixture();
    this.bookings = createBookingState(this.products);
    this.idempotentOrders.clear();
    this.storeOrderTokens.clear();
  }
}

export const db = new MockDatabase();
