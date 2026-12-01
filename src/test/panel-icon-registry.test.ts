// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { icons } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { registeredIconNames } from '@salepilot/ui/atoms/iconRegistry';
import '@salepilot/ui/icons/panel';

const SRC = join(process.cwd(), 'src');

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'test' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });

/** Atributos y propiedades que nombran un icono: `name="Search"`, `icon: 'Search'`, `leadingIcon={x ? 'A' : 'B'}`. */
const ICON_REFERENCE = /(?:\bname|\w*[Ii]con\w*)\s*(?:=|:)\s*\{?[^\n;{}]*?/.source;

describe('registro de iconos del panel', () => {
  it('incluye todo icono que el código pide por nombre', () => {
    const known = new Set([...Object.keys(icons), 'Trash2', 'Fingerprint', 'History']);
    const registered = new Set(registeredIconNames());
    const reference = new RegExp(`${ICON_REFERENCE}`);
    const missing = new Set<string>();
    for (const file of sources(SRC)) {
      for (const line of readFileSync(file, 'utf8').split('\n')) {
        if (!reference.test(line)) continue;
        for (const [, name] of line.matchAll(/['"]([A-Z][A-Za-z0-9]*)['"]/g)) {
          if (name && known.has(name) && !registered.has(name)) missing.add(`${name} (${file.slice(SRC.length + 1)})`);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });
});
