// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { icons } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Icon } from '@/shared/ui';
import { HELP_ARTICLES, HELP_CATEGORIES } from '@/app/pages/help/helpCatalog.constants';

const SRC = join(process.cwd(), 'src');

const listSources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listSources(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });

const isInside = (path: string, folder: string) => path.replaceAll('\\', '/').includes(`/src/${folder}`);

describe('Parte 7: iconos del catálogo de ayuda', () => {
  const names = [...HELP_CATEGORIES.map((c) => c.icon), ...HELP_ARTICLES.map((a) => a.icon)];

  it.each([...new Set(names)])('el icono %s existe en lucide y se dibuja decorativo', (name) => {
    expect(Object.keys(icons)).toContain(name);
    const { container } = render(<Icon name={name} />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('Parte 7: guardas de iconografía', () => {
  const files = listSources(SRC).filter(
    (f) => !isInside(f, 'test') && !isInside(f, 'mocks') && !isInside(f, 'shared/ui'),
  );

  it('ningún archivo fuera de shared/ui, test y mocks importa lucide-react como valor', () => {
    const offenders = files.filter((f) => /import\s+(?!type\b)[^;]*from\s+['"]lucide-react['"]/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('el tamaño de <Icon> sale del prop size, no de clases h-N w-N (fuera del catálogo y de casos responsivos)', () => {
    const tag = /<Icon\b[^<]*?\/>/g;
    const offenders = listSources(SRC)
      .filter((f) => !isInside(f, 'test') && !isInside(f, 'app/pages/designSystem'))
      .flatMap((f) => (readFileSync(f, 'utf8').match(tag) ?? []).map((m) => ({ f, m })))
      .filter(({ m }) => /className="[^"]*\b(?:h|w)-\d/.test(m) && /\bname=|\bicon=/.test(m))
      .map(({ f, m }) => `${f}: ${m.replace(/\s+/g, ' ')}`);
    // Desviaciones aceptadas: tamaños no tokenizados (7, 10, 12) o responsivos.
    const unexpected = offenders.filter((o) => !/(?:h|w)-(?:7|10|12)\b|sm:(?:h|w)-/.test(o));
    expect(unexpected).toEqual([]);
  });
});
