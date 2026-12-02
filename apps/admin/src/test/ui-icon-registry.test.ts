import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { registeredIconNames } from '@salepilot/ui/atoms/iconRegistry';

const ICONS_PANEL = join(import.meta.dirname, '..', '..', '..', '..', 'packages', 'ui', 'src', 'icons', 'panel.ts');
const UI_SRC = join(import.meta.dirname, '..', '..', '..', '..', 'packages', 'ui', 'src');

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === 'icons' ? [] : sources(path);
    return /\.tsx?$/.test(entry) ? [path] : [];
  });

/** Todo nombre de icono que existe en el conjunto completo del panel (descarta textos que no son iconos). */
const knownIconNames = (): Set<string> => new Set([...readFileSync(ICONS_PANEL, 'utf8').matchAll(/^\s+([A-Z][A-Za-z0-9]*): [A-Za-z0-9]+,$/gm)].map((match) => match[1] ?? ''));

/** Nombres de icono que `packages/ui` pide por nombre: `name="X"`, `name: 'X'`, `icon: 'X'` o `icon="X"` (también en los mapas de iconos). */
const usedByPackage = (): string[] => {
  const names = new Set<string>();
  const pattern = /(?:\b(?:name|icon|leadingIcon|trailingIcon|startIcon|endIcon)\s*[:=]\s*\{?\s*)['"]([A-Z][A-Za-z0-9]+)['"]/g;
  for (const file of sources(UI_SRC)) {
    for (const match of readFileSync(file, 'utf8').matchAll(pattern)) {
      if (match[1]) names.add(match[1]);
    }
  }
  const known = knownIconNames();
  return [...names].filter((name) => known.has(name));
};

describe('iconos de los componentes de @salepilot/ui en apps/admin', () => {
  it('detecta los iconos del paquete (la prueba no queda vacía)', () => {
    expect(usedByPackage().length).toBeGreaterThan(20);
  });

  it('todo icono que pide el paquete está registrado (el Laboratorio muestra los componentes sin huecos)', () => {
    const registered = new Set(registeredIconNames());
    expect(usedByPackage().filter((name) => !registered.has(name))).toEqual([]);
  });
});
