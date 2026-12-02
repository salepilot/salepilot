import { expect, test } from '@playwright/test';

/**
 * Catálogo de componentes (`/catalog.html?preview=1`, solo en desarrollo): ninguna sección desborda en horizontal
 * a los seis anchos de la estrategia responsive. Cubre las muestras de organismos de la tarea C7.
 *
 * Ejecutar: `npx playwright test e2e/design-system-responsive.spec.ts --project=chromium-desktop`
 */
const WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
const VIEWPORT_HEIGHT = 900;
const SECTIONS = ['foundations', 'actions', 'data', 'navigation', 'feedback', 'store', 'inventory'] as const;
const TOLERANCE_PX = 1;
const TEST_TIMEOUT_MS = 240_000;

for (const width of WIDTHS) {
  test(`el catálogo no desborda en horizontal a ${width} px`, async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Inestable en firefox con el servidor de desarrollo (esperas largas y doble h1 intermitente); se cubre en chromium y webkit.');
    test.setTimeout(TEST_TIMEOUT_MS);
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
    for (const section of SECTIONS) {
      await page.goto(`/catalog.html?preview=1&entry=${section}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `sección ${section} a ${width} px`).toBeLessThanOrEqual(TOLERANCE_PX);
    }
  });
}
