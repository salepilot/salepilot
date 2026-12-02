import { esCO } from './locales/es-CO';
import type { TranslationKey } from './types';
import { LOCALE } from './format.constants';
import { setUiTranslator } from '@salepilot/ui/i18n/translator';

const REGEX_FLAGS = 'g';

function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

/**
 * Función de traducción tipada en base al catálogo es-CO.
 * Si la clave no existe en tiempo de compilación, falla el typecheck.
 */
/** Traduce una clave cualquiera del catálogo (sin tipado: la usan los componentes de `packages/ui`). */
export function translateKey(key: string, params?: Record<string, string | number>): string {
  const raw = getNestedValue(esCO as unknown as Record<string, unknown>, key);
  const text = raw ?? key;
  if (!params) {
    return text;
  }
  return Object.entries(params).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`{{${k}}}`, REGEX_FLAGS), String(v)),
    text
  );
}

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  return translateKey(key, params);
}

// Los componentes compartidos (`packages/ui`) traducen con el catálogo del panel.
setUiTranslator(translateKey);

export function useTranslation() {
  return { t, locale: LOCALE };
}
