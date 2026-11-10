import { expect, test, type Page } from '@playwright/test';

/**
 * Auditoría responsive de las pantallas de la tienda de O4 (inicio, categoría,
 * búsqueda, catálogo completo, políticas, 404, carrito y sus plantillas por documento) a 360, 640, 768, 1024, 1280 y 1536 px.
 * Falla si la página desborda en horizontal e informa ruta, ancho y culpables.
 *
 * Requiere el mock de «La Juguetería»: `npm run dev` y `?mock=storevisible`.
 */

const PORT = process.env.PORT ?? '3000';
const STORE_ORIGIN = process.env.STORE_URL ?? `http://la-jugueteria.localhost:${PORT}`;
const WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
const VIEWPORT_HEIGHT = 900;

const SCREENS = [
  { name: 'Inicio de la tienda', path: '/?mock=storevisible' },
  { name: 'Categoría', path: '/c/bebes' },
  { name: 'Búsqueda con resultados', path: '/search?q=sonajero' },
  { name: 'Todos los productos', path: '/search' },
  { name: 'Política de envíos', path: '/politicas/shipping' },
  { name: 'Página no encontrada', path: '/enlace-que-no-existe' },
  { name: 'Carrito', path: '/cart' },
] as const;

/** Mismas pantallas con las plantillas por documento de categoría, búsqueda, carrito y 404 (`?mock=storetemplates`). */
const TEMPLATE_SCREENS = [
  { name: 'Categoría con plantilla', path: '/c/bebes?mock=storetemplates', extra: 'Preguntas frecuentes' },
  { name: 'Búsqueda con plantilla', path: '/search?q=sonajero&mock=storetemplates' },
  { name: 'Carrito con plantilla', path: '/cart?mock=storetemplates' },
  { name: 'Página no encontrada con plantilla', path: '/enlace-que-no-existe?mock=storetemplates', extra: 'Preguntas frecuentes' },
] as const;

type OverflowReport = {
  screen: string;
  route: string;
  pageOverflow: number;
  contentOverflow: number;
  offenders: string[];
};

const measureOverflow = (page: Page): Promise<Omit<OverflowReport, 'screen' | 'route'>> =>
  page.evaluate(() => {
    const root = document.documentElement;
    const content = document.querySelector<HTMLElement>('#main-content');
    const overflow = (element: HTMLElement): number => Math.max(0, element.scrollWidth - element.clientWidth);

    const offenders = Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return rect.width > 0 && style.position !== 'fixed' && rect.right > root.clientWidth + 1;
      })
      .slice(0, 5)
      .map((element) => {
        const className = typeof element.className === 'string' ? element.className.trim().split(/\s+/).slice(0, 3).join(' ') : '';
        return `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${className ? ` (${className})` : ''}`;
      });

    return {
      pageOverflow: overflow(root),
      contentOverflow: content ? overflow(content) : 0,
      offenders,
    };
  });

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  await page.waitForTimeout(250);
};

test.describe('Responsive de la tienda (O4)', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 });

  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-desktop', 'Un solo proyecto; el ancho lo fija el test.');
  });

  for (const width of WIDTHS) {
    test(`sin scroll horizontal a ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
      const violations: OverflowReport[] = [];

      for (const screen of [...SCREENS, ...TEMPLATE_SCREENS]) {
        await page.goto(`${STORE_ORIGIN}${screen.path}`);
        await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
        await settle(page);
        if ('extra' in screen) {
          // La sección extra prueba que la plantilla del escenario se aplicó y se pinta junto a la del sistema.
          await expect(page.getByRole('heading', { name: screen.extra })).toBeVisible();
        }

        const { pageOverflow, contentOverflow, offenders } = await measureOverflow(page);
        if (pageOverflow > 1 || contentOverflow > 1) {
          violations.push({ screen: screen.name, route: screen.path, pageOverflow, contentOverflow, offenders });
        }
      }

      expect(
        violations,
        `Pantallas con scroll horizontal a ${width} px:\n${violations
          .map((violation) => `- ${violation.screen} (${violation.route}): ${violation.pageOverflow} px`)
          .join('\n')}`,
      ).toEqual([]);
    });
  }
});
