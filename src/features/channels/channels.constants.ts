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
} as const;

/** Pestaña activa en la dirección, para que el enlace sea compartible y sobreviva a la recarga. */
export const CHANNEL_TAB_PARAM = 'tab';

/** Parámetros con los que el servidor devuelve a /channels tras la autorización del proveedor. */
export const CONNECT_RESULT_PARAMS = {
  connected: 'connected',
  error: 'error',
} as const;

export const PLAN_LIMIT_CODE = 'plan_limit_reached';
export const EMPTY_CONNECT_ERROR = 'empty_connect_session';

export const CHANNEL_OPTIONS = [
  { id: CHANNEL_TYPES.whatsapp, label: 'settings.wizard.whatsappBusinessApi', color: 'text-[var(--color-success-text)] bg-[var(--color-success-bg)]' },
  { id: CHANNEL_TYPES.instagram, label: 'settings.wizard.instagramDirect', color: 'text-[var(--color-primary)] bg-[var(--color-primary-light)]' },
  { id: CHANNEL_TYPES.messenger, label: 'settings.wizard.facebookMessenger', color: 'text-[var(--color-info-text)] bg-[var(--color-info-bg)]' },
  { id: CHANNEL_TYPES.webchat, label: 'settings.wizard.webchatWidget', color: 'text-[var(--color-warning-text)] bg-[var(--color-warning-bg)]' },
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
