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
