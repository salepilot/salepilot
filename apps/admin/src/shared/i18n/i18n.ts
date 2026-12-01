import { esCO } from './locales/es-CO';
import type { TranslationKey } from './types';
import { LOCALE } from './format.constants';

const getNestedValue = (root: unknown, path: string): string | undefined => {
  let current: unknown = root;
  for (const part of path.split('.')) {
    if (current && typeof current === 'object' && part in current) {
      current = Reflect.get(current, part);
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
};

/** Traducción tipada contra el catálogo es-CO. Los parámetros se escriben como `{{nombre}}`. */
export const t = (key: TranslationKey, params?: Record<string, string | number>): string => {
  const text = getNestedValue(esCO, key) ?? key;
  if (!params) return text;
  return Object.entries(params).reduce((acc, [name, value]) => acc.split(`{{${name}}}`).join(String(value)), text);
};

export const useTranslation = () => ({ t, locale: LOCALE });
