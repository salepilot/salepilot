import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { DS_COMPONENTS } from '@/app/pages/designSystemShowcase.constants';

const SRC = join(process.cwd(), 'src');

const listFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });

const read = (path: string) => readFileSync(path, 'utf8');
const toPosix = (path: string) => path.split(/[\\/]/).join('/');

const PKG = join(process.cwd(), 'packages', 'ui', 'src');
const isShim = (path: string): boolean => /^export \* from '@salepilot\/ui\//.test(read(path).trim());

/** Componentes de shared/ui: los que viven en el panel y los que ya viven en `packages/ui` (el panel solo conserva un atajo). */
const uiFiles = (): Array<{ rel: string; abs: string }> => {
  const own = listFiles(join(SRC, 'shared', 'ui')).filter((abs) => !isShim(abs)).map((abs) => ({ rel: toPosix(relative(join(SRC, 'shared', 'ui'), abs)), abs }));
  const shared = listFiles(PKG)
    .map((abs) => ({ rel: toPosix(relative(PKG, abs)), abs }))
    .filter(({ rel }) => /^(atoms|molecules|organisms|templates|commerce)\//.test(rel) && !/(^|\/)index\.ts$/.test(rel));
  const seen = new Set(own.map(({ rel }) => rel));
  return [...own, ...shared.filter(({ rel }) => !seen.has(rel))];
};
const uiFile = (rel: string): string => (uiFiles().find((file) => file.rel === rel)?.abs ?? join(SRC, 'shared', 'ui', rel));

/**
 * Archivos que aún definen columnas responsive propias (sm:grid-cols-*, etc.). Es un trinquete: no se pueden
 * añadir archivos nuevos (usa RESPONSIVE_GRID) y, al migrar uno, hay que quitarlo de la lista. Las herramientas de
 * desarrollo (`mocks/`) quedan fuera.
 */
const RESPONSIVE_GRID_BASELINE = [
  'app/components/PageSkeletons.tsx',
  'app/pages/landing/HeroSection.tsx',
  'app/pages/landing/PlatformPreview.tsx',
];

describe('Design System: guardas de consistencia', () => {
  it('todo componente de shared/ui está en el inventario o tiene muestra en vivo', () => {
    const showcaseSource = [
      join(SRC, 'app', 'pages', 'DesignSystemShowcase.tsx'),
      ...listFiles(join(SRC, 'app', 'pages', 'designSystem')),
    ]
      .map(read)
      .join('\n');
    const inventory = new Set(DS_COMPONENTS.map((component) => component.name));
    const components = uiFiles()
      .map(({ abs }) => abs)
      .filter((file) => /[\\/][A-Z][A-Za-z]+\.tsx$/.test(file))
      .map((file) => file.split(/[\\/]/).pop()?.replace('.tsx', '') ?? '');

    const missing = components.filter(
      (name) =>
        !Array.from(inventory).some((entry) => entry.split(' / ').includes(name)) &&
        !new RegExp(`\\b${name}\\b`).test(showcaseSource),
    );
    expect(missing).toEqual([]);
  });

  it('Card es un contenedor pasivo: lo pulsable es CardButton (botón real)', () => {
    const card = read(uiFile('atoms/Card.tsx'));
    expect(card).not.toMatch(/role=|tabIndex|onKeyDown|as unknown as/);
    expect(read(uiFile('atoms/CardButton.tsx'))).toContain('<button');
  });

  it('el centro de ayuda usa las recetas de rejilla y no define columnas propias', () => {
    const files = [join(SRC, 'app', 'pages', 'Help.tsx'), ...listFiles(join(SRC, 'app', 'pages', 'help'))].filter(
      (file) => file.endsWith('.tsx'),
    );
    const offenders = files.filter((file) => /grid-cols-/.test(read(file))).map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it('ninguna pantalla nueva inventa columnas responsive: usa RESPONSIVE_GRID', () => {
    const using = listFiles(SRC)
      .filter((file) => file.endsWith('.tsx'))
      .map((file) => toPosix(relative(SRC, file)))
      .filter((file) => !file.startsWith('test/') && !file.startsWith('mocks/') && !file.startsWith('app/pages/designSystem/'))
      .filter((file) => /(sm|md|lg|xl|2xl):grid-cols-/.test(read(join(SRC, file))));

    const added = using.filter((file) => !RESPONSIVE_GRID_BASELINE.includes(file));
    const stale = RESPONSIVE_GRID_BASELINE.filter((file) => !using.includes(file));
    expect({ added, stale }).toEqual({ added: [], stale: [] });
  });
});

/**
 * Guardas de la re-auditoría con los criterios de 1F (`docs/decisiones.md`). Son trinquetes: no se pueden
 * sumar archivos a una lista de excepciones y, al migrar uno, hay que quitarlo.
 */
const sourceFiles = () =>
  listFiles(SRC)
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => toPosix(relative(SRC, file)))
    .filter((file) => !file.startsWith('test/') && !file.startsWith('mocks/'));

/** Listados que aún muestran `ViewModeToggle` sin `ListToolbar`. Vacía: todos están migrados. */
const LIST_TOOLBAR_BASELINE: string[] = [];

/** Pantallas que muestran un `Spinner`: solo esperas sin forma conocida (retorno de pasarela o de acceso). */
const SPINNER_ALLOWED = ['features/auth/pages/AccessReturn.tsx', 'features/auth/pages/ImpersonationHandoff.tsx', 'features/storefront/pages/CheckoutResultPage.tsx'];

/** Pantallas con retorno y título que aún no usan `DetailHeader`. Vacía: las fichas ya están migradas. */
const DETAIL_HEADER_BASELINE: string[] = [];

describe('Re-auditoría 1F: guardas de consistencia', () => {
  it('todo ViewModeToggle de un listado va dentro de ListToolbar', () => {
    const offenders = sourceFiles()
      .filter((file) => file.startsWith('features/'))
      .filter((file) => {
        const source = read(join(SRC, file));
        return source.includes('<ViewModeToggle') && !source.includes('<ListToolbar');
      });
    const added = offenders.filter((file) => !LIST_TOOLBAR_BASELINE.includes(file));
    const stale = LIST_TOOLBAR_BASELINE.filter((file) => !offenders.includes(file));
    expect({ added, stale }).toEqual({ added: [], stale: [] });
  });

  it('toda pantalla con retorno y título usa DetailHeader', () => {
    const offenders = sourceFiles()
      .filter((file) => file.startsWith('features/') && file.includes('/pages/'))
      .filter((file) => {
        const source = read(join(SRC, file));
        return source.includes('<BackButton') && source.includes('<h1') && !source.includes('<DetailHeader');
      });
    const added = offenders.filter((file) => !DETAIL_HEADER_BASELINE.includes(file));
    const stale = DETAIL_HEADER_BASELINE.filter((file) => !offenders.includes(file));
    expect({ added, stale }).toEqual({ added: [], stale: [] });
  });

  it('Skeleton es decorativo y todo contenedor de carga anuncia con role="status"', () => {
    const skeleton = read(join(SRC, 'shared', 'ui', 'atoms', 'Skeleton.tsx')).replace(/\/\*[\s\S]*?\*\//g, '');
    expect(skeleton).not.toMatch(/role=/);

    const missing = sourceFiles().flatMap((file) => {
      const source = read(join(SRC, file));
      const found: string[] = [];
      let index = source.indexOf('aria-busy="true"');
      while (index !== -1) {
        const start = source.lastIndexOf('<', index);
        const end = source.indexOf('>', index);
        const tag = source.slice(start, end);
        if (!tag.includes('role="status"')) found.push(`${file}: ${tag.split('\n')[0]?.trim() ?? ''}`);
        index = source.indexOf('aria-busy="true"', index + 1);
      }
      return found;
    });
    expect(missing).toEqual([]);
  });

  it('Spinner solo aparece en esperas sin forma conocida', () => {
    const using = sourceFiles()
      .filter((file) => !file.startsWith('shared/ui/') && !file.startsWith('app/pages/designSystem/'))
      .filter((file) => read(join(SRC, file)).includes('<Spinner'));
    const added = using.filter((file) => !SPINNER_ALLOWED.includes(file));
    const stale = SPINNER_ALLOWED.filter((file) => !using.includes(file));
    expect({ added, stale }).toEqual({ added: [], stale: [] });
  });
});

/**
 * Todo componente de `shared/ui` tiene una muestra en vivo en alguna sección del catálogo `/ui` (se organiza
 * por uso; la capa de Atomic Design es un badge del bloque, no una pestaña). Un componente nuevo sin muestra
 * rompe la prueba; la lista de pendientes está vacía y debe seguir así.
 */

/** Componentes que se muestran a través de un hook del propio sistema, no con una etiqueta. */
const SAMPLE_VIA_HOOK: Record<string, RegExp> = {
  'organisms/Toast': /\buseToast\(\)/,
};

/** Componentes sin muestra en vivo en el catálogo. Vacía: todos tienen muestra. */
const LIVE_SAMPLE_BASELINE: string[] = [];

describe('Design System: muestra en vivo en alguna sección', () => {
  it('todo componente de shared/ui se muestra en alguna sección del catálogo', () => {
    const samples = listFiles(join(SRC, 'app', 'pages', 'designSystem'))
      .filter((file) => file.endsWith('.tsx'))
      .map((file) => ({ file: toPosix(file), source: read(file) }))
      .concat([{ file: 'DesignSystemShowcase.tsx', source: read(join(SRC, 'app', 'pages', 'DesignSystemShowcase.tsx')) }])
      .filter((sample) => !sample.file.includes('InventorySection'));

    const pending = uiFiles()
      .map(({ rel }) => rel)
      .filter((file) => /(^|\/)[A-Z][A-Za-z]+\.tsx$/.test(file))
      .map((file) => file.replace(/\.tsx$/, ''))
      .filter((component) => {
        // Un archivo puede exportar el componente con otro nombre (p. ej. `TrialBanner` en `TrialManagerBanner`).
        const names = new Set([component.split('/').pop() ?? '']);
        for (const match of read(uiFile(`${component}.tsx`)).matchAll(/export (?:const|function|class) ([A-Z][A-Za-z0-9]*)/g)) {
          if (match[1]) names.add(match[1]);
        }
        const viaHook = SAMPLE_VIA_HOOK[component];
        return !samples.some(
          (sample) =>
            ([...names].some((name) => new RegExp(`<${name}\\b`).test(sample.source)) || (viaHook?.test(sample.source) ?? false)),
        );
      });

    const added = pending.filter((component) => !LIVE_SAMPLE_BASELINE.includes(component));
    const stale = LIVE_SAMPLE_BASELINE.filter((component) => !pending.includes(component));
    expect({ added, stale }).toEqual({ added: [], stale: [] });
  });
});
