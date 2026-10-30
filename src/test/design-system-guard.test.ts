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
 * añadir archivos nuevos (usa RESPONSIVE_GRID) y, al migrar uno, hay que quitarlo de la lista.
 */
const RESPONSIVE_GRID_BASELINE = [
  'app/components/PageSkeletons.tsx',
  'app/pages/DesignSystemShowcase.tsx',
  'app/pages/landing/BentoGridFeatures.tsx',
  'app/pages/landing/HeroSection.tsx',
  'app/pages/landing/MetricsGrid.tsx',
  'app/pages/landing/PlatformPreview.tsx',
  'app/pages/landing/RoiCalculator.tsx',
  'app/pages/landing/WorkflowSection.tsx',
  'features/bot/components/BotConfigSections/BusinessRulesSection.tsx',
  'features/bot/components/BotConfigSections/IdentitySection.tsx',
  'features/bot/components/BotConfigSections/QuickRepliesSection.tsx',
  'features/bot/pages/BotConfigDetail.tsx',
  'features/channels/components/ConnectForm.tsx',
  'features/contacts/pages/ContactDetail.tsx',
  'features/dashboard/pages/Dashboard.tsx',
  'features/orders/components/OrderFilters.tsx',
  'features/orders/components/ProductModal.tsx',
  'features/orders/pages/Catalog.tsx',
  'features/orders/pages/OrderDetail.tsx',
  'features/store-settings/components/BrandingSection.tsx',
  'features/store-settings/components/StoreSettingsForm.tsx',
  'features/storefront/pages/CartPage.tsx',
  'features/storefront/pages/CheckoutPage.tsx',
  'features/storefront/pages/ProductDetailPage.tsx',
  'features/storefront/pages/StorefrontHome.tsx',
  'mocks/panel/DevPanel.tsx',
  'mocks/panel/SessionTab.tsx',
  'shared/ui/commerce/molecules/VariantSelector.tsx',
  'shared/ui/commerce/organisms/StoreFooter.tsx',
  'shared/ui/commerce/templates/CatalogListingLayout.tsx',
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
      .filter((file) => !file.startsWith('test/') && !file.startsWith('app/pages/designSystem/'))
      .filter((file) => /(sm|md|lg|xl|2xl):grid-cols-/.test(read(join(SRC, file))));

    const added = using.filter((file) => !RESPONSIVE_GRID_BASELINE.includes(file));
    const stale = RESPONSIVE_GRID_BASELINE.filter((file) => !using.includes(file));
    expect({ added, stale }).toEqual({ added: [], stale: [] });
  });
});
