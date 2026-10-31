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
