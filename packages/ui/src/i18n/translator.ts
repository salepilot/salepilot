import { LOCALE } from './format.constants';

/**
 * Textos de los componentes compartidos. `packages/ui` no trae catálogo: cada app registra su traductor al arrancar
 * (`setUiTranslator`) y los componentes lo usan con `useTranslation()`. Sin traductor registrado, la clave se muestra tal cual.
 */
export type UiTranslate = (key: string, params?: Record<string, string | number>) => string;

let translator: UiTranslate = (key) => key;

export const setUiTranslator = (next: UiTranslate): void => {
  translator = next;
};

export const translate: UiTranslate = (key, params) => translator(key, params);

/** Misma forma que el hook del panel (`{ t, locale }`), para que mover un componente no cambie su código. */
export const useTranslation = (): { t: UiTranslate; locale: typeof LOCALE } => ({ t: translate, locale: LOCALE });

const readLeaf = (root: unknown, path: string): string | undefined => {
  let current: unknown = root;
  for (const part of path.split('.')) {
    if (current && typeof current === 'object' && part in current) current = Reflect.get(current, part);
    else return undefined;
  }
  return typeof current === 'string' ? current : undefined;
};

/**
 * Traductor sobre uno o más catálogos anidados, en orden de prioridad (el primero que tenga la clave gana). Los parámetros
 * se escriben como `{{nombre}}`. Una app lo usa para mezclar el catálogo del paquete con el suyo sin duplicar claves.
 */
export const createCatalogTranslator =
  (...catalogs: readonly object[]): UiTranslate =>
  (key, params) => {
    const text = catalogs.reduce<string | undefined>((found, catalog) => found ?? readLeaf(catalog, key), undefined) ?? key;
    if (!params) return text;
    return Object.entries(params).reduce((acc, [name, value]) => acc.split(`{{${name}}}`).join(String(value)), text);
  };
