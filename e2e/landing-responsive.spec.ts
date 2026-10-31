import { expect, test, type Page } from '@playwright/test';

/**
 * Auditoría responsive de la landing (patrón L1 de 1F) a 360, 640, 768, 1024, 1280 y 1536 px.
 * Falla si la página o alguna sección desborda en horizontal, y comprueba que la demostración
 * conserva un control de pausa accesible en todos los anchos.
 * Ejecutar: `npm run test:e2e -- landing-responsive --project=chromium-desktop`.
 */
const WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
const VIEWPORT_HEIGHT = 900;
const SECTION_IDS = ['metrics', 'platform', 'how-it-works', 'calculator', 'faq'] as const;

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  await page.waitForTimeout(200);
};

test.describe('Landing responsive', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 });

  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-desktop', 'Un solo proyecto; el ancho lo fija el test.');
  });

  for (const width of WIDTHS) {
    test(`sin scroll horizontal a ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
      await page.goto('/landing');
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 45_000 });
      await settle(page);

      for (const id of SECTION_IDS) {
        const section = page.locator(`#${id}`);
        await expect(section, `la sección ${id} existe`).toHaveCount(1);
        await section.scrollIntoViewIfNeeded();
        const sectionOverflow = await section.evaluate((element) => element.scrollWidth - element.clientWidth);
        expect(sectionOverflow, `la sección ${id} no desborda a ${width} px`).toBeLessThanOrEqual(1);
      }

      await expect(page.getByRole('button', { name: /^(Pausar|Reanudar) la demostración$/i })).toBeVisible();

      // La acción principal cabe en el encabezado desde 420 px; el login, entre 640 y 1023 y desde 1280.
      const header = page.locator('header').first();
      const login = header.getByRole('link', { name: 'Iniciar sesión' });
      const signup = header.getByRole('link', { name: 'Crear cuenta' });
      if (width >= 420) await expect(signup, `«Crear cuenta» visible a ${width} px`).toBeVisible();
      else await expect(signup, `«Crear cuenta» en el menú a ${width} px`).toBeHidden();
      if (width >= 640 && (width < 1024 || width >= 1280)) {
        await expect(login, `«Iniciar sesión» visible a ${width} px`).toBeVisible();
      } else {
        await expect(login, `«Iniciar sesión» oculto a ${width} px`).toBeHidden();
      }

      await page.evaluate(() => window.scrollTo(0, 0));
      await settle(page);
      const { pageOverflow, offenders } = await page.evaluate(() => {
        const root = document.documentElement;
        const offenders = Array.from(document.querySelectorAll<HTMLElement>('body *'))
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            const style = window.getComputedStyle(element);
            return rect.width > 0 && style.position !== 'fixed' && rect.right > root.clientWidth + 1;
          })
          .slice(0, 5)
          .map((element) => {
            const className =
              typeof element.className === 'string' ? element.className.trim().split(/\s+/).slice(0, 3).join(' ') : '';
            return `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${className ? ` (${className})` : ''}`;
          });
        return { pageOverflow: Math.max(0, root.scrollWidth - root.clientWidth), offenders };
      });

      expect(pageOverflow, `desbordes a ${width} px: ${offenders.join(', ')}`).toBeLessThanOrEqual(1);
    });
  }
});
