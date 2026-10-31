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
    const components = listFiles(join(SRC, 'shared', 'ui'))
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
    const card = read(join(SRC, 'shared', 'ui', 'atoms', 'Card.tsx'));
    expect(card).not.toMatch(/role=|tabIndex|onKeyDown|as unknown as/);
    expect(read(join(SRC, 'shared', 'ui', 'atoms', 'CardButton.tsx'))).toContain('<button');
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

/** Listados que aún muestran `ViewModeToggle` sin `ListToolbar` (se migran en el sprint S5, Canales). */
const LIST_TOOLBAR_BASELINE = ['features/channels/pages/Settings.tsx'];

/** Pantallas que muestran un `Spinner`: solo esperas sin forma conocida (retorno de pasarela o de acceso). */
const SPINNER_ALLOWED = ['features/auth/pages/AccessReturn.tsx', 'features/storefront/pages/CheckoutResultPage.tsx'];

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
 * Todo componente de `shared/ui` tiene una muestra en vivo en el catálogo `/ui`, en la pestaña de su capa
 * (átomos, moléculas u organismos; los de comercio y las plantillas, en cualquiera). Es un trinquete: no se
 * pueden sumar componentes a la lista de pendientes y, al añadir la muestra, hay que quitarlo.
 */
const SAMPLE_FILE_BY_LAYER: Record<string, RegExp> = {
  atoms: /DesignSystemAtomsTab/,
  molecules: /DesignSystemMoleculesTab/,
  organisms: /Organism/,
  templates: /./,
  commerce: /./,
};

/** Componentes que aún no tienen muestra en vivo en su pestaña (deuda del sprint S6, Design System). */
const LIVE_SAMPLE_BASELINE = [
  'atoms/BrandIcons',
  'atoms/BrandLogo',
  'atoms/LinkButton',
  'atoms/SafeHtml',
  'atoms/Table',
  'commerce/atoms/JsonLd',
  'commerce/molecules/SearchBox',
  'commerce/molecules/VariantSelector',
  'commerce/organisms/ContactBlock',
  'commerce/organisms/HowItWorks',
  'commerce/organisms/ProductCard',
  'commerce/organisms/StoryBlock',
  'commerce/templates/CheckoutLayout',
  'molecules/BackButton',
  'molecules/MaskedValue',
  'molecules/MoneyText',
  'molecules/SmartLink',
  'molecules/SubscriptionStatusChip',
  'organisms/Toast',
  'organisms/TrialManagerBanner',
  'organisms/UnsavedChangesGuard',
];

describe('Design System: muestra en vivo en la pestaña de su capa', () => {
  it('todo componente de shared/ui se muestra en la pestaña de su categoría', () => {
    const samples = listFiles(join(SRC, 'app', 'pages', 'designSystem'))
      .filter((file) => file.endsWith('.tsx'))
      .map((file) => ({ file: toPosix(file), source: read(file) }))
      .concat([{ file: 'DesignSystemShowcase.tsx', source: read(join(SRC, 'app', 'pages', 'DesignSystemShowcase.tsx')) }])
      .filter((sample) => !sample.file.includes('InventoryTab'));

    const pending = listFiles(join(SRC, 'shared', 'ui'))
      .map((file) => toPosix(relative(join(SRC, 'shared', 'ui'), file)))
      .filter((file) => /(^|\/)[A-Z][A-Za-z]+\.tsx$/.test(file))
      .map((file) => file.replace(/\.tsx$/, ''))
      .filter((component) => {
        const name = component.split('/').pop() ?? '';
        const layer = component.split('/')[0] ?? '';
        const allowed = SAMPLE_FILE_BY_LAYER[layer] ?? /./;
        const tag = new RegExp(`<${name}\\b`);
        return !samples.some((sample) => allowed.test(sample.file) && tag.test(sample.source));
      });

    const added = pending.filter((component) => !LIVE_SAMPLE_BASELINE.includes(component));
    const stale = LIVE_SAMPLE_BASELINE.filter((component) => !pending.includes(component));
    expect({ added, stale }).toEqual({ added: [], stale: [] });
  });
});
