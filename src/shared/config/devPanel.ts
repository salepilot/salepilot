/* eslint-disable i18next/no-literal-string -- nombre de evento del navegador, no es texto visible */
/**
 * Los menús del panel piden abrir o cerrar el panel de desarrollo del mock (otra raíz de React, solo
 * `npm run dev`) con este evento, sin importar nada de `mocks/`.
 */
export const DEV_PANEL_TOGGLE_EVENT = 'salepilot:dev-panel:toggle';

export const requestDevPanelToggle = (): void => {
  window.dispatchEvent(new CustomEvent(DEV_PANEL_TOGGLE_EVENT));
};

/**
 * El panel de desarrollo avisa que el servidor simulado cambió lo que entrega de la sesión (p. ej. el rol
 * de prueba): la app vuelve a leer su perfil sin recargar. Solo se emite en `npm run dev`.
 */
export const DEV_SESSION_CHANGED_EVENT = 'salepilot:dev-panel:session-changed';

export const notifyDevSessionChanged = (): void => {
  window.dispatchEvent(new CustomEvent(DEV_SESSION_CHANGED_EVENT));
};

/**
 * Oculta el disparador flotante mientras haya al menos una página que lo pida: las páginas con menú (el
 * panel) lo reemplazan por una entrada del menú y la página de aterrizaje (landing) no lo muestra.
 * Donde no hay menú ni se pide ocultarlo, el flotante se queda.
 */
let triggerHides = 0;
const triggerListeners = new Set<() => void>();

export const hideDevPanelTrigger = (): (() => void) => {
  triggerHides += 1;
  triggerListeners.forEach((listener) => listener());
  return () => {
    triggerHides -= 1;
    triggerListeners.forEach((listener) => listener());
  };
};

export const subscribeDevPanelTrigger = (listener: () => void): (() => void) => {
  triggerListeners.add(listener);
  return () => {
    triggerListeners.delete(listener);
  };
};

export const isDevPanelTriggerHidden = (): boolean => triggerHides > 0;
