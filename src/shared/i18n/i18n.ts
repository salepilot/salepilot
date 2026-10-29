import { esCO } from './locales/es-CO';
import type { TranslationKey } from './types';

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
 * Permite autocompletado con TranslationKey y fallback opcional en texto plano.
 */
export function t(
  key: TranslationKey | (string & {}),
  paramsOrDefault?: Record<string, string | number> | string
): string {
  const raw = getNestedValue(esCO as unknown as Record<string, unknown>, key);
  const fallback = typeof paramsOrDefault === 'string' ? paramsOrDefault : key;
  const text = raw ?? fallback;
  if (!paramsOrDefault || typeof paramsOrDefault === 'string') {
    return text;
  }
  return Object.entries(paramsOrDefault).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`{{${k}}}`, 'g'), String(v)),
    text
  );
}

export function useTranslation() {
  return { t, locale: 'es-CO' as const };
}
