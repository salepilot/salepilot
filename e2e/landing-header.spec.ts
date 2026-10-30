import { expect, test } from '@playwright/test';

/**
 * El encabezado de la landing no corta ni superpone sus controles a ningún ancho.
 * Ejecutar: `npm run test:e2e -- landing-header --project=chromium-desktop`
 */
/** Margen lateral mínimo: un control pegado al borde se ve cortado aunque no desborde. */
const GUTTER = 16;
const WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;

for (const width of WIDTHS) {
  test(`encabezado de la landing sin cortes a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/landing');
    const header = page.locator('header').first();
    // El esqueleto de carga tiene encabezado sin enlaces: se espera al encabezado real.
    await header.locator('a[href$="/signup"]').waitFor({ state: 'attached', timeout: 45_000 });
    await expect(header).toBeVisible();

    const boxes = await header.evaluate((element) => {
      const visible = Array.from(element.querySelectorAll<HTMLElement>('a, button')).filter(
        (node) => node.offsetParent !== null && node.getClientRects().length > 0,
      );
      return visible.map((node) => {
        const rect = node.getBoundingClientRect();
        return { label: node.textContent?.trim() || node.getAttribute('aria-label') || '', left: rect.left, right: rect.right };
      });
    });

    expect(boxes.length, 'el encabezado tiene controles visibles').toBeGreaterThan(1);
    for (const box of boxes) {
      expect(box.left, `${box.label} empieza dentro de la pantalla`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${box.label} termina dentro de la pantalla`).toBeLessThanOrEqual(width - GUTTER);
    }
    const ordered = [...boxes].sort((a, b) => a.left - b.left);
    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1];
      const current = ordered[index];
      if (previous && current) {
        expect(current.left, `${current.label} no se superpone con ${previous.label}`).toBeGreaterThanOrEqual(previous.right - 1);
      }
    }
  });
}
