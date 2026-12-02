import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { uiEsCO } from '@salepilot/ui/i18n/locales/es-CO';
import { esCO } from '@/shared/i18n/locales/es-CO';

const UI_SRC = join(import.meta.dirname, '..', '..', 'packages', 'ui', 'src');

const leaves = (node: unknown, prefix = ''): Map<string, string> => {
  const out = new Map<string, string>();
  if (typeof node === 'string') {
    out.set(prefix, node);
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      for (const [path, text] of leaves(value, prefix ? `${prefix}.${key}` : key)) out.set(path, text);
    }
  }
  return out;
};

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === 'locales' ? [] : sources(path);
    return /\.tsx?$/.test(entry) ? [path] : [];
  });

const PANEL = leaves(esCO);
const PACKAGE = leaves(uiEsCO);

/** Claves de texto que cita `packages/ui` (cualquier literal con forma `a.b.c` que exista en el catálogo del panel). */
const usedKeys = (): Set<string> => {
  const keys = new Set<string>();
  for (const file of sources(UI_SRC)) {
    for (const match of readFileSync(file, 'utf8').matchAll(/['"`]([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+)['"`]/g)) {
      if (match[1] && PANEL.has(match[1])) keys.add(match[1]);
    }
  }
  return keys;
};

describe('catálogo de textos de @salepilot/ui', () => {
  it('trae todas las claves que usan los componentes del paquete', () => {
    const missing = [...usedKeys()].filter((key) => !PACKAGE.has(key));
    expect(missing).toEqual([]);
  });

  it('no inventa ni duplica claves: cada texto coincide con el del catálogo del panel', () => {
    const divergent = [...PACKAGE].filter(([key, text]) => PANEL.get(key) !== text).map(([key]) => key);
    expect(divergent).toEqual([]);
  });

  it('no trae claves que el paquete no usa', () => {
    const used = usedKeys();
    expect([...PACKAGE.keys()].filter((key) => !used.has(key))).toEqual([]);
  });
});
