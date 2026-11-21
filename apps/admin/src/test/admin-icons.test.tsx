import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Icon, type IconName } from '@salepilot/ui';

const SRC = join(import.meta.dirname, '..');

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === 'test' || entry === 'locales' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(entry) ? [path] : [];
  });

/** Nombres de icono escritos como `name="X"`, `icon: 'X'` o en los mapas de iconos (`ChartLine`, `Table2`, …). */
const USED = (() => {
  const names = new Set<string>();
  const pattern = /(?:\bname=|\bicon:\s*|\b(?:chart|table|ok|degraded|down):\s*(?:\{\s*icon:\s*)?)['"]([A-Z][A-Za-z0-9]+)['"]/g;
  for (const file of sources(SRC)) {
    for (const match of readFileSync(file, 'utf8').matchAll(pattern)) {
      if (match[1]) names.add(match[1]);
    }
  }
  return [...names];
})();

describe('iconos de apps/admin', () => {
  it('detecta los iconos usados (la prueba no queda vacía)', () => {
    expect(USED.length).toBeGreaterThan(20);
  });

  it('todo icono que usa el admin está en su registro y se pinta', () => {
    const missing = USED.filter((name) => {
      const { container, unmount } = render(<Icon name={name as IconName} />);
      const drawn = container.querySelector('svg') !== null;
      unmount();
      return !drawn;
    });
    expect(missing).toEqual([]);
  });
});
