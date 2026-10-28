/** Selectores del encabezado principal de cada pantalla (identificadores, no texto visible). */
export const MAIN_HEADING_SELECTOR = 'main h1, #main-content h1, h1';
export const MAIN_CONTENT_ID = 'main-content';

/** Hace enfocable un elemento que no lo es por defecto (p. ej. un título). */
export const makeFocusable = (element: HTMLElement): void => {
  if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) element.tabIndex = -1;
};
