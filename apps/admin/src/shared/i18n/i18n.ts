import { createCatalogTranslator, setUiTranslator, uiEsCO } from '@salepilot/ui/i18n';
import { esCO } from './locales/es-CO';
import type { TranslationKey } from './types';
import { LOCALE } from './format.constants';

/** El catálogo del admin manda; el de `@salepilot/ui` cubre los textos de los componentes del paquete (sin duplicar claves). */
const translateKey = createCatalogTranslator(esCO, uiEsCO);

/** Traducción tipada contra el catálogo es-CO del admin. Los parámetros se escriben como `{{nombre}}`. */
export const t = (key: TranslationKey, params?: Record<string, string | number>): string => translateKey(key, params);

/** Traduce una clave construida (sin tipado): el Laboratorio UI la usa para las entradas por componente. */
export const tKey = (key: string, params?: Record<string, string | number>): string => translateKey(key, params);

// Los componentes de `packages/ui` traducen con este mismo traductor (catálogo del admin + catálogo del paquete).
setUiTranslator(translateKey);

export const useTranslation = () => ({ t, locale: LOCALE });
