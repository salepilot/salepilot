import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tKey } from '@/shared/i18n';
import { LAB_ENTRY_DEFS } from '@/features/uilab/uilab.registry';
import { LAB_LAYERS } from '@/features/uilab/uilab.constants';

const ROOT = join(import.meta.dirname, '..', '..', '..', '..');
const UI_SRC = join(ROOT, 'packages', 'ui', 'src');
const ADMIN_UI = join(ROOT, 'apps', 'admin', 'src', 'shared', 'ui');

/**
 * Componentes que existen en el paquete y todavía no tienen entrada en el Laboratorio UI. Debe estar VACÍA: si agregas un
 * componente a `packages/ui` (o a `apps/admin/src/shared/ui`), su entrada va en el mismo trabajo (`features/uilab/entries`).
 */
const PENDING: readonly string[] = [];

const lowerFirst = (value: string): string => `${value.charAt(0).toLowerCase()}${value.slice(1)}`;
const stem = (file: string): string => file.replace(/\.tsx?$/, '');
const tsxFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.endsWith('.tsx')).map((entry) => stem(entry.name));

/** `<capa>-<archivo>` de cada componente del paquete, a partir de los archivos reales (la fuente de verdad es el disco). */
const packageComponentIds = (): string[] => {
  const ids: string[] = [];
  for (const layer of ['atoms', 'molecules', 'organisms', 'templates'] as const) {
    for (const name of tsxFiles(join(UI_SRC, layer))) ids.push(`${layer}-${lowerFirst(name)}`);
  }
  for (const tier of ['atoms', 'molecules', 'organisms', 'templates'] as const) {
    for (const name of tsxFiles(join(UI_SRC, 'commerce', tier))) ids.push(`shop-${lowerFirst(name)}`);
  }
  // El editor de imágenes vive en una subcarpeta de los organismos.
  for (const name of tsxFiles(join(UI_SRC, 'organisms', 'imageEditor'))) {
    if (name === 'ImageEditorDialog') ids.push(`organisms-${lowerFirst(name)}`);
  }
  return ids;
};

const adminComponentIds = (): string[] => [
  ...tsxFiles(ADMIN_UI).map((name) => `controlPlane-${lowerFirst(name)}`),
  // `selectClasses.ts` es el estilo del select nativo que usan los listados: se muestra como un componente más.
  'controlPlane-selectClasses',
];

const registered = (): string[] => LAB_ENTRY_DEFS.map((def) => def.id);

describe('Laboratorio UI: cobertura de componentes', () => {
  it('no deja pendientes', () => {
    expect(PENDING).toEqual([]);
  });

  it('todo componente de packages/ui tiene entrada en el Laboratorio', () => {
    const missing = packageComponentIds().filter((id) => !registered().includes(id) && !PENDING.includes(id));
    expect(missing).toEqual([]);
  });

  it('todo componente propio del admin tiene entrada en el Laboratorio', () => {
    const missing = adminComponentIds().filter((id) => !registered().includes(id) && !PENDING.includes(id));
    expect(missing).toEqual([]);
  });

  it('no hay entradas huérfanas ni repetidas', () => {
    const known = new Set([...packageComponentIds(), ...adminComponentIds()]);
    const ids = registered();
    expect(ids.filter((id) => !known.has(id))).toEqual([]);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  it('cada entrada está en una capa conocida y tiene descripción y uso traducidos (sin claves crudas)', () => {
    for (const def of LAB_ENTRY_DEFS) {
      expect(LAB_LAYERS).toContain(def.layer);
      for (const field of ['description', 'usedIn'] as const) {
        const key = `uiLab.entries.${def.id}.${field}`;
        const text = tKey(key);
        expect(text, key).not.toBe(key);
        expect(text.trim().length, key).toBeGreaterThan(0);
      }
    }
  });

  it('la tienda declara su capa de Atomic Design', () => {
    expect(LAB_ENTRY_DEFS.filter((def) => def.layer === 'shop' && !def.tier).map((def) => def.id)).toEqual([]);
  });
});
