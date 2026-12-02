import { goToThisApp } from './goToThisApp';

export const INVALID_REDIRECT_ERROR = 'invalid_provider_redirect';

/**
 * Sale hacia la dirección de autorización que entregó el servidor. Solo se acepta https o una ruta
 * de esta misma aplicación; cualquier otra cosa (javascript:, data:, http de otro sitio) se rechaza.
 */
export const redirectToProvider = (url: string): void => {
  const target = new URL(url, window.location.origin);
  const isSameOrigin = target.origin === window.location.origin;
  if (target.protocol !== 'https:' && !isSameOrigin) throw new Error(INVALID_REDIRECT_ERROR);
  if (isSameOrigin) {
    goToThisApp(`${target.pathname}${target.search}`);
    return;
  }
  window.location.assign(target.toString());
};
