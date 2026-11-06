import { expect, test, type Page } from '@playwright/test';

/**
 * Responsive del editor de apariencia (tareas P12): recorre la lista, cada tarea y el recorrido de ayuda
 * a 360, 640, 768, 1024, 1280 y 1536 px.
 *
 * - Falla si la página desborda en horizontal.
 * - Falla si las filas, los controles del panel o la tarjeta del recorrido quedan fuera del viewport.
 * - Falla si un control mide menos de 44 px.
 *
 * Ejecutar: `npx playwright test appearance-editor-responsive --project=chromium-desktop`
 */

const WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
const VIEWPORT_HEIGHT = 900;
const TASKS = ['template', 'colors', 'type', 'logo', 'home', 'announcement', 'sections', 'purchase'] as const;
const MIN_TARGET_PX = 44;
/** Pasos del recorrido con la banda de ideas presente (primera visita): una por grupo más vista previa, guardar y publicar. */
const TOUR_STEPS = 7;

const MOCK_EMAIL = 'carlos.mendoza@ejemplo.co';
const MOCK_PASSWORD = 'ClaveActual123';
const EDITOR_PATH = '/store-settings/apariencia';

const loginWithMockUser = async (page: Page): Promise<void> => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('textbox', { name: /correo electrónico/i }).fill(MOCK_EMAIL);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.locator('input[autocomplete="current-password"]').fill(MOCK_PASSWORD);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.locator('#main-content h1')).toBeVisible({ timeout: 20_000 });
};

/** Navegación interna sin recargar: conserva el token en memoria. */
const navigateInApp = async (page: Page, path: string): Promise<void> => {
  await page.evaluate((nextPath) => {
    window.history.pushState({}, '', nextPath);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
};

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await page.waitForTimeout(300);
};

const pageOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth));

test.describe('Responsive del editor de apariencia', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 });

  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-desktop', 'Un solo proyecto; el ancho lo fija el test.');
  });

  for (const width of WIDTHS) {
    test(`lista de tareas y recorrido a ${width} px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
      const problems: string[] = [];
      const check = async (label: string): Promise<void> => {
        await settle(page);
        const overflow = await pageOverflow(page);
        if (overflow > 1) problems.push(`${label}: la página desborda ${overflow} px`);
        await page.screenshot({ path: testInfo.outputPath(`${label.replace(/\W+/g, '-')}-${width}.png`) });
      };

      await loginWithMockUser(page);
      await navigateInApp(page, EDITOR_PATH);
      await expect(page.locator('#main-content')).toBeVisible({ timeout: 20_000 });

      // Recorrido de ayuda: se abre solo la primera vez; cada paso debe caber en el viewport.
      const tour = page.getByRole('dialog').filter({ hasText: /Paso \d de \d/ });
      await expect(tour).toBeVisible({ timeout: 20_000 });
      for (let step = 1; step <= TOUR_STEPS; step += 1) {
        await settle(page);
        const box = await tour.boundingBox();
        if (!box || box.x < -1 || box.y < -1 || box.x + box.width > width + 1 || box.y + box.height > VIEWPORT_HEIGHT + 1) {
          problems.push(`recorrido paso ${step}: la tarjeta queda fuera del viewport (${JSON.stringify(box)})`);
        }
        await check(`recorrido-${step}`);
        if (step < TOUR_STEPS) await tour.getByRole('button', { name: 'Siguiente' }).click();
      }
      await page.keyboard.press('Escape');
      await expect(tour).toBeHidden();

      // Lista de tareas: cada fila debe ser un objetivo táctil cómodo y caber en el ancho.
      await navigateInApp(page, EDITOR_PATH);
      const rows = page.locator('main ul li > button');
      await expect(rows.first()).toBeVisible();
      expect(await rows.count()).toBeGreaterThanOrEqual(TASKS.length);
      for (let index = 0; index < TASKS.length; index += 1) {
        const box = await rows.nth(index).boundingBox();
        if (!box || box.x < 0 || box.x + box.width > width + 1) problems.push(`lista: la fila ${index + 1} queda fuera del viewport`);
        else if (box.height < MIN_TARGET_PX - 0.5) problems.push(`lista: la fila ${index + 1} mide ${box.height} px de alto`);
      }
      await check('lista');

      // Cada tarea se abre en su panel: título visible, retorno y «Listo» dentro del viewport.
      for (const task of TASKS) {
        await navigateInApp(page, `${EDITOR_PATH}?task=${task}`);
        const heading = page.locator('#appearance-task-title');
        await expect(heading).toBeVisible();
        for (const control of [page.getByRole('button', { name: /volver a las tareas/i }), page.getByRole('button', { name: 'Listo', exact: true })]) {
          const box = await control.boundingBox();
          if (!box || box.x < 0 || box.x + box.width > width + 1) problems.push(`tarea ${task}: un control del panel queda fuera del viewport`);
          else if (box.height < MIN_TARGET_PX - 0.5 || box.width < MIN_TARGET_PX - 0.5) problems.push(`tarea ${task}: un control del panel mide ${box.width}×${box.height} px`);
        }
        await check(`tarea-${task}`);
      }

      // «Listo» regresa a la lista.
      await page.getByRole('button', { name: 'Listo', exact: true }).click();
      await expect(page.locator('#appearance-task-title')).toBeHidden();

      expect(problems, `Problemas a ${width} px:\n${problems.map((item) => `- ${item}`).join('\n')}`).toEqual([]);
    });
  }
});
