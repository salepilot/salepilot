import { describe, expect, it } from 'vitest';
import { enUS } from '../locales/en-US';
import { esCO } from '../locales/es-CO';

/**
 * R9 / H-19. es-CO es la fuente; en-US aún no se usa en ejecución (solo se carga es-CO).
 * Tope de claves sin traducir al inglés al 2026-11-21 (PROPUESTA ajustable, docs/decisiones.md).
 * Solo puede bajar: al traducir, se reduce este valor hasta 0 (paridad completa).
 */
const MAX_MISSING_EN_US_KEYS = 4704;

function flatten(node: object, prefix = '', out: Map<string, string> = new Map()): Map<string, string> {
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object') {
      flatten(value, path, out);
    } else {
      out.set(path, String(value));
    }
  }
  return out;
}

describe('paridad de catálogos es-CO / en-US', () => {
  const es = flatten(esCO);
  const en = flatten(enUS);

  it('en-US no declara claves que es-CO no tenga', () => {
    const extra = [...en.keys()].filter((key) => !es.has(key));
    expect(extra).toEqual([]);
  });

  it('las claves sin traducir al inglés no superan el tope vigente', () => {
    const missing = [...es.keys()].filter((key) => !en.has(key));
    expect(missing.length).toBeLessThanOrEqual(MAX_MISSING_EN_US_KEYS);
  });
});
