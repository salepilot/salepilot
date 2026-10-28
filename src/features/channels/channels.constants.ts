import { goToThisApp } from '@/shared/navigation';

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

export const CHANNEL_TABS = {
  channels: 'channels',
  integrations: 'integrations',
  branding: 'branding',
} as const;

/** Parámetros con los que el servidor devuelve a /channels tras la autorización del proveedor. */
export const CONNECT_RESULT_PARAMS = {
  connected: 'connected',
  error: 'error',
} as const;

export const PLAN_LIMIT_CODE = 'plan_limit_reached';
export const EMPTY_CONNECT_ERROR = 'empty_connect_session';

export const CHANNEL_OPTIONS = [
  { id: CHANNEL_TYPES.whatsapp, label: 'settings.wizard.whatsappBusinessApi', color: 'text-green-600 bg-green-50' },
  { id: CHANNEL_TYPES.instagram, label: 'settings.wizard.instagramDirect', color: 'text-pink-600 bg-pink-50' },
  { id: CHANNEL_TYPES.messenger, label: 'settings.wizard.facebookMessenger', color: 'text-blue-600 bg-blue-50' },
  { id: CHANNEL_TYPES.webchat, label: 'settings.wizard.webchatWidget', color: 'text-indigo-600 bg-indigo-50' },
] as const;

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
export const ALLOWED_LOGO_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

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
