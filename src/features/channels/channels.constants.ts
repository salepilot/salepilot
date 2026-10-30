import { z } from 'zod';
import { goToThisApp } from '@/shared/navigation';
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
} as const;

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
  { id: CHANNEL_TYPES.whatsapp, label: 'settings.connect.options.whatsapp', color: 'text-[var(--color-success-text)] bg-[var(--color-success-bg)]' },
  { id: CHANNEL_TYPES.instagram, label: 'settings.connect.options.instagram', color: 'text-[var(--color-primary)] bg-[var(--color-primary-light)]' },
  { id: CHANNEL_TYPES.messenger, label: 'settings.connect.options.messenger', color: 'text-[var(--color-info-text)] bg-[var(--color-info-bg)]' },
  { id: CHANNEL_TYPES.webchat, label: 'settings.connect.options.webchat', color: 'text-[var(--color-warning-text)] bg-[var(--color-warning-bg)]' },
] as const;

export const INTEGRATION_OPTIONS = [
  { id: INTEGRATION_PROVIDERS.shopify, label: 'settings.integrationCard.providerShopify', color: 'text-[var(--color-success-text)] bg-[var(--color-success-bg)]' },
  { id: INTEGRATION_PROVIDERS.woocommerce, label: 'settings.integrationCard.providerWoo', color: 'text-[var(--color-primary)] bg-[var(--color-primary-light)]' },
  { id: INTEGRATION_PROVIDERS.customWebhook, label: 'settings.integrationCard.providerWebhook', color: 'text-[var(--color-info-text)] bg-[var(--color-info-bg)]' },
] as const;

/**
 * Sale hacia la dirección de autorización que entregó el servidor. Solo se acepta https o una ruta
 * de esta misma aplicación; cualquier otra cosa (javascript:, data:, http de otro sitio) se rechaza.
 */
export const redirectToProvider = (url: string): void => {
  const target = new URL(url, window.location.origin);
  const isSameOrigin = target.origin === window.location.origin;
  if (target.protocol !== 'https:' && !isSameOrigin) {
    throw new Error(EMPTY_CONNECT_ERROR);
  }
  if (isSameOrigin) {
    goToThisApp(`${target.pathname}${target.search}`);
    return;
  }
  window.location.assign(target.toString());
};
