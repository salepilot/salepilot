import { expect, test } from '@playwright/test';

/**
 * Catálogo de componentes (`/ui/preview`, solo en desarrollo): ninguna pestaña desborda en horizontal
 * a los seis anchos de la estrategia responsive. Cubre las muestras de organismos de la tarea C7.
 *
 * Ejecutar: `npx playwright test e2e/design-system-responsive.spec.ts --project=chromium-desktop`
 */
const WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
const VIEWPORT_HEIGHT = 900;
const TABS = ['atoms', 'molecules', 'organisms', 'commerce'] as const;
const TOLERANCE_PX = 1;

for (const width of WIDTHS) {
  test(`el catálogo no desborda en horizontal a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
    for (const tab of TABS) {
      await page.goto(`/ui/preview?tab=${tab}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `pestaña ${tab} a ${width} px`).toBeLessThanOrEqual(TOLERANCE_PX);
    }
  });
}
