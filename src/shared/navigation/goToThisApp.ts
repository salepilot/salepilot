const POPSTATE_EVENT = 'popstate';

/**
 * Navega dentro de esta misma app sin recargar la página. Con una carga completa se perdería el estado en
 * memoria (el access token y la sesión simulada de los mocks) y el retorno no encontraría sesión.
 */
export const goToThisApp = (path: string): void => {
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent(POPSTATE_EVENT));
};
