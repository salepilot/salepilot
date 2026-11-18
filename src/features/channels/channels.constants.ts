import { z } from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';

export const CHANNEL_TYPES = {
  whatsapp: 'whatsapp',
  instagram: 'instagram',
  messenger: 'messenger',
  webchat: 'webchat',
} as const;

export const CHANNEL_STATUSES = {
  connected: 'connected',
  needsAttention: 'needs_attention',
  disconnected: 'disconnected',
} as const;

export const INTEGRATION_STATUSES = {
  connected: 'connected',
  syncing: 'syncing',
  syncError: 'sync_error',
  disconnected: 'disconnected',
} as const;

export const INTEGRATION_PROVIDERS = {
  shopify: 'shopify',
  woocommerce: 'woocommerce',
  customWebhook: 'custom_webhook',
  servientrega: 'servientrega',
  coordinadora: 'coordinadora',
  interrapidisimo: 'interrapidisimo',
  siigo: 'siigo',
  alegra: 'alegra',
  metaCatalog: 'meta_catalog',
  googleMerchant: 'google_merchant',
} as const;

/** Proveedores que el negocio conecta con las credenciales de su propia cuenta (no usan OAuth de SalePilot). */
export const CREDENTIAL_PROVIDERS = [
  INTEGRATION_PROVIDERS.servientrega,
  INTEGRATION_PROVIDERS.coordinadora,
  INTEGRATION_PROVIDERS.interrapidisimo,
  INTEGRATION_PROVIDERS.siigo,
  INTEGRATION_PROVIDERS.alegra,
] as const;
export type CredentialProvider = (typeof CREDENTIAL_PROVIDERS)[number];

export const isCredentialProvider = (provider: string): provider is CredentialProvider =>
  CREDENTIAL_PROVIDERS.some((candidate) => candidate === provider);

/** Para qué sirve cada integración: ordena el selector de alta y decide qué muestra la tarjeta. */
export const INTEGRATION_GROUPS = {
  store: 'store',
  shipping: 'shipping',
  invoicing: 'invoicing',
  catalog: 'catalog',
  custom: 'custom',
} as const;

/** Orden en que se ofrecen y se muestran los tipos de integración: del más común al más técnico. */
export const INTEGRATION_GROUP_ORDER: readonly IntegrationGroup[] = ['shipping', 'invoicing', 'catalog', 'store', 'custom'];
export type IntegrationGroup = (typeof INTEGRATION_GROUPS)[keyof typeof INTEGRATION_GROUPS];

export const INTEGRATION_GROUP_LABELS: Record<IntegrationGroup, TranslationKey> = {
  store: 'settings.integrationGroups.store',
  shipping: 'settings.integrationGroups.shipping',
  invoicing: 'settings.integrationGroups.invoicing',
  catalog: 'settings.integrationGroups.catalog',
  custom: 'settings.integrationGroups.custom',
};

/** Para qué sirve cada tipo, dicho en beneficio: es lo que se lee al elegir qué conectar. */
export const INTEGRATION_GROUP_DESCRIPTIONS: Record<IntegrationGroup, TranslationKey> = {
  store: 'settings.integrationCategories.store',
  shipping: 'settings.integrationCategories.shipping',
  invoicing: 'settings.integrationCategories.invoicing',
  catalog: 'settings.integrationCategories.catalog',
  custom: 'settings.integrationCategories.custom',
};

export const PROVIDER_GROUP: Record<(typeof INTEGRATION_PROVIDERS)[keyof typeof INTEGRATION_PROVIDERS], IntegrationGroup> = {
  shopify: 'store',
  woocommerce: 'store',
  custom_webhook: 'custom',
  servientrega: 'shipping',
  coordinadora: 'shipping',
  interrapidisimo: 'shipping',
  siigo: 'invoicing',
  alegra: 'invoicing',
  meta_catalog: 'catalog',
  google_merchant: 'catalog',
};

/** Un campo del formulario de credenciales: su nombre es el del cuerpo del contrato (api/openapi.yaml). */
export interface CredentialFieldSpec {
  name: string;
  label: TranslationKey;
  hint?: TranslationKey;
  input: 'text' | 'email' | 'password';
  required: boolean;
  /** Largo mínimo cuando se escribe algo (los campos opcionales vacíos no se validan). */
  min: number;
  max: number;
  /** Mensaje de error del campo; recibe `{ min }`. */
  error: TranslationKey;
}

const GENERIC_CREDENTIAL_FIELDS: readonly CredentialFieldSpec[] = [
  { name: 'identifier', label: 'settings.credentials.shipping.identifier', input: 'text', required: true, min: 1, max: 200, error: 'settings.credentials.errIdentifier' },
  { name: 'secret', label: 'settings.credentials.shipping.secret', hint: 'settings.credentials.secretHint', input: 'password', required: true, min: 8, max: 256, error: 'settings.credentials.errSecret' },
  { name: 'accountCode', label: 'settings.credentials.shipping.accountCode', hint: 'settings.credentials.accountCodeHint', input: 'text', required: false, min: 0, max: 64, error: 'settings.credentials.errAccountCode' },
];

/**
 * Campos de credenciales por proveedor. Alegra (correo y token de API) y Siigo (usuario y llave de acceso) tienen los suyos.
 * PROPUESTA (ajustable): las transportadoras comparten la forma genérica hasta validar con cada una qué pide
 * de verdad; el detalle y lo pendiente están en docs/backend/decisiones.md.
 */
export const CREDENTIAL_FIELDS: Record<CredentialProvider, readonly CredentialFieldSpec[]> = {
  servientrega: GENERIC_CREDENTIAL_FIELDS,
  coordinadora: GENERIC_CREDENTIAL_FIELDS,
  interrapidisimo: GENERIC_CREDENTIAL_FIELDS,
  siigo: [
    { name: 'username', label: 'settings.credentials.siigo.username', input: 'email', required: true, min: 1, max: 200, error: 'settings.credentials.errEmail' },
    { name: 'accessKey', label: 'settings.credentials.siigo.accessKey', hint: 'settings.credentials.secretHint', input: 'password', required: true, min: 8, max: 512, error: 'settings.credentials.errSecret' },
  ],
  alegra: [
    { name: 'email', label: 'settings.credentials.alegra.email', input: 'email', required: true, min: 1, max: 200, error: 'settings.credentials.errEmail' },
    { name: 'token', label: 'settings.credentials.alegra.token', hint: 'settings.credentials.secretHint', input: 'password', required: true, min: 8, max: 256, error: 'settings.credentials.errSecret' },
  ],
};

/** Límites del contrato (api/openapi.yaml: IntegrationCredentials). */
export const INVALID_CREDENTIALS_CODE = 'invalid_credentials';

export const CHANNEL_TABS = {
  channels: 'channels',
  integrations: 'integrations',
} as const;

/** Pestaña activa en la dirección, para que el enlace sea compartible y sobreviva a la recarga. */
export const CHANNEL_TAB_PARAM = 'tab';

/** Parámetros con los que el servidor devuelve a /channels tras la autorización del proveedor. */
export const CONNECT_RESULT_PARAMS = {
  connected: 'connected',
  error: 'error',
} as const;

export const PLAN_LIMIT_CODE = 'plan_limit_reached';
export const FEATURE_NOT_IN_PLAN_CODE = 'feature_not_in_plan';
export const EMPTY_CONNECT_ERROR = 'empty_connect_session';

/** Claves del plan que el servidor entrega en los entitlements. */
export const CHANNEL_LIMIT_KEY = 'channels';
export const CONNECTOR_LIMIT_KEY = 'connectors';
export const INSTAGRAM_FEATURE_KEY = 'channels.instagram';

/** Tamaño de página al listar; el contrato pagina por cursor. */
export const LIST_PAGE_SIZE = 100;

/** Nombre máximo y mínimo que admite el contrato (api/openapi.yaml: connect-sessions). */
export const CONNECT_NAME_MIN = 2;
export const CONNECT_NAME_MAX = 80;

/** Códigos con que el servidor devuelve `?error=` (ChannelConnectErrorCode en el contrato). */
export const connectErrorCodeSchema = z.enum([
  'access_denied',
  'provider_unavailable',
  'state_mismatch',
  'session_expired',
  'plan_limit_reached',
]);

export const CONNECT_ERROR_MESSAGES: Record<z.infer<typeof connectErrorCodeSchema>, TranslationKey> = {
  access_denied: 'settings.connect.errors.access_denied',
  provider_unavailable: 'settings.connect.errors.provider_unavailable',
  state_mismatch: 'settings.connect.errors.state_mismatch',
  session_expired: 'settings.connect.errors.session_expired',
  plan_limit_reached: 'settings.connect.errors.plan_limit_reached',
};

export const CHANNEL_OPTIONS = [
  { id: CHANNEL_TYPES.whatsapp, label: 'settings.connect.options.whatsapp', hint: 'settings.connect.requirements.whatsapp', steps: ['settings.connect.steps.whatsapp1', 'settings.connect.steps.whatsapp2', 'settings.connect.steps.whatsapp3', 'settings.connect.steps.whatsapp4'], notice: 'settings.connect.notices.whatsappCost', color: 'text-[var(--color-success-text)] bg-[var(--color-success-bg)]' },
  { id: CHANNEL_TYPES.instagram, label: 'settings.connect.options.instagram', hint: 'settings.connect.requirements.instagram', steps: ['settings.connect.steps.instagram1', 'settings.connect.steps.instagram2', 'settings.connect.steps.instagram3', 'settings.connect.steps.instagram4'], color: 'text-[var(--color-primary)] bg-[var(--color-primary-light)]' },
  { id: CHANNEL_TYPES.messenger, label: 'settings.connect.options.messenger', hint: 'settings.connect.requirements.messenger', steps: ['settings.connect.steps.messenger1', 'settings.connect.steps.messenger2', 'settings.connect.steps.messenger3'], color: 'text-[var(--color-info-text)] bg-[var(--color-info-bg)]' },
  { id: CHANNEL_TYPES.webchat, label: 'settings.connect.options.webchat', hint: 'settings.connect.requirements.webchat', color: 'text-[var(--color-warning-text)] bg-[var(--color-warning-bg)]' },
] as const;

/**
 * Canales que se conectan con un proveedor (OAuth). El chat web de la tienda no se conecta aquí:
 * se activa en Mi tienda (asistente). Los canales `webchat` ya creados se siguen mostrando y gestionando.
 */
export const CONNECTABLE_CHANNEL_OPTIONS = CHANNEL_OPTIONS.filter((option) => option.id !== CHANNEL_TYPES.webchat);

export const INTEGRATION_OPTIONS = [
  { id: INTEGRATION_PROVIDERS.shopify, group: 'store', hint: 'settings.connect.integrationHints.shopify', label: 'settings.integrationCard.providerShopify', color: 'text-[var(--color-success-text)] bg-[var(--color-success-bg)]' },
  { id: INTEGRATION_PROVIDERS.woocommerce, group: 'store', hint: 'settings.connect.integrationHints.woocommerce', label: 'settings.integrationCard.providerWoo', color: 'text-[var(--color-primary)] bg-[var(--color-primary-light)]' },
  { id: INTEGRATION_PROVIDERS.customWebhook, group: 'custom', hint: 'settings.connect.integrationHints.custom_webhook', label: 'settings.integrationCard.providerWebhook', color: 'text-[var(--color-info-text)] bg-[var(--color-info-bg)]' },
  { id: INTEGRATION_PROVIDERS.servientrega, group: 'shipping', hint: 'settings.connect.integrationHints.shipping', label: 'settings.integrationCard.providerServientrega', color: 'text-[var(--color-warning-text)] bg-[var(--color-warning-bg)]' },
  { id: INTEGRATION_PROVIDERS.coordinadora, group: 'shipping', hint: 'settings.connect.integrationHints.shipping', label: 'settings.integrationCard.providerCoordinadora', color: 'text-[var(--color-warning-text)] bg-[var(--color-warning-bg)]' },
  { id: INTEGRATION_PROVIDERS.interrapidisimo, group: 'shipping', hint: 'settings.connect.integrationHints.shipping', label: 'settings.integrationCard.providerInterrapidisimo', color: 'text-[var(--color-warning-text)] bg-[var(--color-warning-bg)]' },
  { id: INTEGRATION_PROVIDERS.siigo, group: 'invoicing', hint: 'settings.connect.integrationHints.invoicing', label: 'settings.integrationCard.providerSiigo', color: 'text-[var(--color-info-text)] bg-[var(--color-info-bg)]' },
  { id: INTEGRATION_PROVIDERS.alegra, group: 'invoicing', hint: 'settings.connect.integrationHints.invoicing', label: 'settings.integrationCard.providerAlegra', color: 'text-[var(--color-info-text)] bg-[var(--color-info-bg)]' },
  { id: INTEGRATION_PROVIDERS.metaCatalog, group: 'catalog', hint: 'settings.connect.integrationHints.meta_catalog', label: 'settings.integrationCard.providerMetaCatalog', color: 'text-[var(--color-primary)] bg-[var(--color-primary-light)]' },
  { id: INTEGRATION_PROVIDERS.googleMerchant, group: 'catalog', hint: 'settings.connect.integrationHints.google_merchant', label: 'settings.integrationCard.providerGoogleMerchant', color: 'text-[var(--color-success-text)] bg-[var(--color-success-bg)]' },
] as const;

/** Sale hacia la dirección de autorización del servidor (solo https o esta misma app). Vive en shared/navigation. */
export { redirectToProvider } from '@/shared/navigation';

/** Webhook propio: límites del contrato (api/openapi.yaml: CustomWebhookUpdate). */
export const WEBHOOK_URL_MAX = 2048;
export const WEBHOOK_SECRET_MIN = 16;
export const WEBHOOK_SECRET_MAX = 128;
export const INVALID_WEBHOOK_URL_CODE = 'invalid_webhook_url';
/** Encabezado con el que SalePilot firma cada envío (HMAC-SHA256 con el secreto del negocio). */
export const WEBHOOK_SIGNATURE_HEADER = 'X-SalePilot-Signature';

/** Mensaje de error del formulario del webhook propio según el código del servidor. */
export const WEBHOOK_ERROR_MESSAGES = {
  default: 'settings.webhook.errorMessage',
  [INVALID_WEBHOOK_URL_CODE]: 'settings.webhook.errUrlRejected',
  [PLAN_LIMIT_CODE]: 'settings.webhook.errPlan',
  [FEATURE_NOT_IN_PLAN_CODE]: 'settings.webhook.errPlan',
} as const satisfies Record<string, TranslationKey>;
